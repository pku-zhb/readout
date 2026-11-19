#!/usr/bin/env bun
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { compileDeck } from "../src/core/compiler";
import { ensureBuiltinsRegistered, parseDeck } from "../src/core/parser";
import { exportCatalogMarkdown } from "../src/core/registries";
import type { Diagnostic } from "../src/core/types";

const args = process.argv.slice(2);
ensureBuiltinsRegistered();

if (args.includes("--catalog")) {
  console.log(exportCatalogMarkdown());
  process.exit(0);
}

const staticOnly = args.includes("--static-only");
const jsonMode = args.includes("--json");
const shotIdx = args.indexOf("--screenshots");
const screenshotsDir = shotIdx >= 0 ? resolve(args[shotIdx + 1]) : null;
const vaultIdx = args.indexOf("--vault");
const vaultName = vaultIdx >= 0 ? args[vaultIdx + 1] : "Harbor Drive";

const fileArg = args.find(
  (a, idx) =>
    !a.startsWith("-") &&
    (shotIdx < 0 || idx !== shotIdx + 1) &&
    (vaultIdx < 0 || idx !== vaultIdx + 1)
);

if (!fileArg) {
  console.error("Usage: bun cli/doctor.ts <deck.md> [--static-only] [--screenshots <dir>] [--catalog] [--json]");
  process.exit(2);
}

const deckPath = resolve(fileArg);
if (!existsSync(deckPath)) {
  console.error(`ERROR: File not found: ${deckPath}`);
  process.exit(2);
}

const raw = readFileSync(deckPath, "utf8");
const ast = parseDeck(raw);
const compiled = compileDeck(ast);
const diagnostics: Diagnostic[] = [...compiled.diagnostics];

let domReport: any = { ran: false, slides: [] };

if (!staticOnly) {
  try {
    execFileSync("pgrep", ["-x", "Obsidian"], { stdio: "ignore" });
    const pkgRoot = resolve(dirname(new URL(import.meta.url).pathname), "..");
    const stylesCss = readFileSync(resolve(pkgRoot, "styles.css"), "utf8");

    const evalScript = `(async () => {
      const fs = require("fs");
      const css = ${JSON.stringify(stylesCss)};
      const cssVars = ${JSON.stringify(compiled.cssVarsStyle)};
      const slidesHtml = ${JSON.stringify(compiled.slidesHtml)};
      const charts = ${JSON.stringify(
        compiled.charts.map((c) => ({
          domId: c.domId,
          slideLabel: c.slideLabel,
          slotIndex: c.slotIndex,
          data: c.spec.data,
          layout: c.spec.layout,
          config: c.spec.config,
        }))
      )};
      const shotDir = ${JSON.stringify(screenshotsDir)};

      // Load Plotly 2.35.2 in-process if not already cached
      if (!window.__ibDeckPlotly) {
        await new Promise((res) => {
          if (window.Plotly && window.Plotly.newPlot) { window.__ibDeckPlotly = window.Plotly; return res(true); }
          const s = document.createElement("script");
          s.src = "https://cdn.plot.ly/plotly-2.35.2.min.js";
          s.onload = () => { window.__ibDeckPlotly = window.Plotly; res(true); };
          s.onerror = () => { window.__ibDeckPlotly = app.plugins.plugins["obsidian-plotly"]?.Plotly || null; res(false); };
          document.head.appendChild(s);
        });
      }
      const Plotly = window.__ibDeckPlotly;

      const host = document.createElement("div");
      host.style.cssText = "position:fixed;left:-20000px;top:0;width:1280px;pointer-events:none;z-index:-1;";
      document.body.appendChild(host);
      const shadow = host.attachShadow({ mode: "open" });

      const st = document.createElement("style");
      st.textContent = css + "\\n.ibd-slide { height: auto !important; min-height: 720px !important; transform: none !important; }";
      shadow.appendChild(st);

      const root = document.createElement("div");
      root.className = "ibd-view-root";
      root.setAttribute("style", cssVars + "; --ibd-scale: 1;");
      root.innerHTML = slidesHtml.map(h => '<div class="ibd-slide-shell" style="width:1280px;height:auto;">' + h + '</div>').join("\\n");
      shadow.appendChild(root);

      const chartResults = [];
      for (const ch of charts) {
        const el = root.querySelector("#" + ch.domId);
        if (!el || !Plotly) continue;
        let err = null;
        try {
          await Plotly.newPlot(el, ch.data, ch.layout, ch.config);
        } catch (e) { err = String(e); }

        const svg = el.querySelector("svg.main-svg");
        const svgRect = svg?.getBoundingClientRect();
        const legTraces = [...el.querySelectorAll("g.legend g.traces")].map(g => {
          const r = g.getBoundingClientRect();
          return { label: (g.textContent || "").trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height };
        }).filter(x => x.w > 0 && x.h > 0);

        const legOverlaps = [];
        for (let a = 0; a < legTraces.length; a++) {
          for (let b = a + 1; b < legTraces.length; b++) {
            const A = legTraces[a], B = legTraces[b];
            const xo = Math.min(A.right, B.right) - Math.max(A.left, B.left);
            const yo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
            if (xo > 2.5 && yo > 2.5) legOverlaps.push({ a: A.label, b: B.label, xOverlap: Math.round(xo) });
          }
        }

        const legRect = el.querySelector("g.legend")?.getBoundingClientRect();
        const plotRect = el.querySelector("g.bglayer rect.bg, .nsewdrag")?.getBoundingClientRect();
        const legPlotOverlap = (legRect && plotRect && legRect.width > 0 && plotRect.width > 0)
          ? Math.round(Math.min(legRect.bottom, plotRect.bottom) - Math.max(legRect.top, plotRect.top))
          : 0;

        const dataLabels = [...el.querySelectorAll("g.bartext text, g.textpoint text, g.annotation-text-g")]
          .map(t => { const r = t.getBoundingClientRect(); return { text: (t.textContent || "").trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; })
          .filter(x => x.text.length > 0 && x.w > 1 && x.h > 1);

        const dataOverlaps = [];
        for (let a = 0; a < dataLabels.length; a++) {
          for (let b = a + 1; b < dataLabels.length; b++) {
            const A = dataLabels[a], B = dataLabels[b];
            const xo = Math.min(A.right, B.right) - Math.max(A.left, B.left);
            const yo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
            if (xo > 3 && yo > 3) dataOverlaps.push({ a: A.text, b: B.text, xOverlap: Math.round(xo), yOverlap: Math.round(yo) });
          }
        }

        const edgeClips = [];
        if (svgRect && svgRect.width > 0) {
          for (const dl of dataLabels) {
            if (svgRect.top - dl.top > 4) edgeClips.push({ edge: "top", item: dl.text, px: Math.round(svgRect.top - dl.top) });
            if (dl.bottom - svgRect.bottom > 4) edgeClips.push({ edge: "bottom", item: dl.text, px: Math.round(dl.bottom - svgRect.bottom) });
            if (svgRect.left - dl.left > 4) edgeClips.push({ edge: "left", item: dl.text, px: Math.round(svgRect.left - dl.left) });
            if (dl.right - svgRect.right > 4) edgeClips.push({ edge: "right", item: dl.text, px: Math.round(dl.right - svgRect.right) });
          }
        }

        const tiltedTicks = [...el.querySelectorAll(".xtick text, .ytick text")]
          .map(t => t.getAttribute("transform") || "").filter(tr => tr.includes("rotate")).length;
        const deformedBars = [...el.querySelectorAll("g.bartext")]
          .map(t => t.getAttribute("transform") || "").filter(tr => tr.includes("rotate") || /scale\\(0\\.[0-7]/.test(tr)).length;

        chartResults.push({
          slideLabel: ch.slideLabel,
          slotIndex: ch.slotIndex,
          err,
          legOverlaps,
          legPlotOverlap: legPlotOverlap > 0 ? legPlotOverlap : 0,
          dataOverlaps,
          edgeClips: edgeClips.slice(0, 4),
          tiltedTicks,
          deformedBars
        });
      }

      const slides = [...root.querySelectorAll("section.ibd-slide")].map(sec => {
        const label = sec.getAttribute("data-slide") || "Slide";
        const chromeless = sec.classList.contains("is-chromeless");
        const secRect = sec.getBoundingClientRect();
        let maxBottom = 0;
        for (const child of sec.querySelectorAll(".ibd-header, .ibd-workspace, .ibd-sowhat")) {
          const r = child.getBoundingClientRect();
          if (r.height > 0) maxBottom = Math.max(maxBottom, r.bottom - secRect.top);
        }
        const usedPx = chromeless ? 720 : Math.round(maxBottom + 40);
        return { label, heightPx: usedPx, widthPx: Math.round(sec.scrollWidth) };
      });

      host.remove();

      if (shotDir) {
        const { buildStandaloneHtml } = { buildStandaloneHtml: null };
        const remote = require("electron").remote || require("@electron/remote");
        if (remote?.BrowserWindow) {
          const win = new remote.BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: { offscreen: true } });
          const fullHtml = "<!DOCTYPE html><html><head><meta charset='utf-8'><script src='https://cdn.plot.ly/plotly-2.35.2.min.js'><\\/script><style>html,body{margin:0;padding:0;width:1280px;height:720px;overflow:hidden;}" + css + ".ibd-slide-shell{display:none;width:1280px;height:720px;box-shadow:none;}.ibd-slide-shell.is-current{display:block;}.ibd-slide{transform:none !important;}</style></head><body><div class='ibd-view-root' style='" + cssVars + ";--ibd-scale:1;'>" + slidesHtml.map((h,i)=>"<div class='ibd-slide-shell"+(i===0?" is-current":"")+"'>"+h+"</div>").join("") + "</div><script>const C=" + JSON.stringify(charts) + ";window.onload=async()=>{for(const c of C){const e=document.getElementById(c.domId);if(e&&window.Plotly)await Plotly.newPlot(e,c.data,c.layout,c.config);}window.__ready=true;};<\\/script></body></html>";
          const tmpHtml = shotDir + "/__render.html";
          fs.mkdirSync(shotDir, { recursive: true });
          fs.writeFileSync(tmpHtml, fullHtml);
          await win.loadURL("file://" + tmpHtml);
          await new Promise(r => setTimeout(r, 1200));
          for (let i = 0; i < slidesHtml.length; i++) {
            await win.webContents.executeJavaScript("document.querySelectorAll('.ibd-slide-shell').forEach((e,k)=>e.classList.toggle('is-current',k===" + i + "));window.dispatchEvent(new Event('resize'));");
            await new Promise(r => setTimeout(r, 250));
            const img = await win.webContents.capturePage();
            fs.writeFileSync(shotDir + "/P" + String(i + 1).padStart(2, "0") + ".png", img.toPNG());
          }
          try { fs.unlinkSync(tmpHtml); } catch {}
          win.destroy();
        }
      }

      return JSON.stringify({ ran: true, slides, chartResults });
    })()`;

    if (screenshotsDir) mkdirSync(screenshotsDir, { recursive: true });
    const rawOut = execFileSync("obsidian-safe", ["eval", `vault=${vaultName}`, `code=${evalScript}`], {
      encoding: "utf8",
      timeout: 40000,
    }).trim();
    const braceIdx = rawOut.indexOf("{");
    if (braceIdx >= 0) {
      domReport = JSON.parse(rawOut.slice(braceIdx));
      for (const s of domReport.slides || []) {
        if (s.heightPx > 722) {
          diagnostics.push({
            severity: "ERROR",
            code: "SLIDE_OVERFLOW_Y",
            location: s.label,
            message: `Slide content reaches ${s.heightPx}px (+${s.heightPx - 720}px over 720px canvas).`,
            fix: `Reduce chart \`height:\` by ~${s.heightPx - 705}px or condense rows.`,
          });
        }
        if (s.widthPx > 1284) {
          diagnostics.push({
            severity: "ERROR",
            code: "SLIDE_OVERFLOW_X",
            location: s.label,
            message: `Slide content width reaches ${s.widthPx}px (+${s.widthPx - 1280}px over 1280px).`,
            fix: "Shorten wide table headers or cell text.",
          });
        }
      }
      for (const c of domReport.chartResults || []) {
        const loc = `${c.slideLabel} S${c.slotIndex}`;
        if (c.err) {
          diagnostics.push({ severity: "ERROR", code: "PLOTLY_ERR", location: loc, message: c.err, fix: "Fix chart data." });
        }
        if (c.legOverlaps?.length) {
          const o = c.legOverlaps[0];
          diagnostics.push({
            severity: "ERROR",
            code: "LEGEND_OVERLAP",
            location: loc,
            message: `Legend items overlap (${o.a} vs ${o.b}: ${o.xOverlap}px).`,
            fix: "Shorten trace names.",
          });
        }
        if (c.legPlotOverlap > 2) {
          diagnostics.push({
            severity: "ERROR",
            code: "LEGEND_PLOT_OVERLAP",
            location: loc,
            message: `Legend overlaps plot area by ${c.legPlotOverlap}px.`,
            fix: "Increase `margin.t` or shorten legend labels.",
          });
        }
        if (c.dataOverlaps?.length) {
          const d = c.dataOverlaps[0];
          diagnostics.push({
            severity: "ERROR",
            code: "DATA_LABEL_OVERLAP",
            location: loc,
            message: `Data labels collide (${d.a} vs ${d.b}: ${d.xOverlap}×${d.yOverlap}px).`,
            fix: "Expand `yRange` / `y2Range` or hide tiny segment labels.",
          });
        }
        if (c.edgeClips?.length) {
          const cl = c.edgeClips[0];
          diagnostics.push({
            severity: "ERROR",
            code: "SVG_EDGE_CLIP",
            location: loc,
            message: `Label "${cl.item}" clips past ${cl.edge} edge by ${cl.px}px.`,
            fix: `Expand axis range or margin.`,
          });
        }
        if (c.tiltedTicks > 0) {
          diagnostics.push({
            severity: "ERROR",
            code: "TILTED_TICKS",
            location: loc,
            message: `${c.tiltedTicks} rotated tick label(s).`,
            fix: "Wrap long category labels with `<br>`.",
          });
        }
        if (c.deformedBars > 0) {
          diagnostics.push({
            severity: "ERROR",
            code: "DEFORMED_BARTEXT",
            location: loc,
            message: `${c.deformedBars} deformed bar label(s).`,
            fix: "Shorten bar text.",
          });
        }
      }
    }
  } catch {
    // Obsidian not running or eval skipped — static AST checks still apply
  }
}

const errors = diagnostics.filter((d) => d.severity === "ERROR");
const warns = diagnostics.filter((d) => d.severity === "WARN");

if (jsonMode) {
  console.log(
    JSON.stringify(
      {
        file: deckPath,
        slides: ast.slides.length,
        theme: compiled.theme.id,
        liveDomChecked: domReport.ran,
        errors: errors.length,
        warnings: warns.length,
        diagnostics,
        slideHeights: domReport.slides,
      },
      null,
      2
    )
  );
  process.exit(errors.length > 0 ? 1 : 0);
}

console.log(`=== IB Deck Doctor: ${deckPath.split("/").pop()} ===`);
console.log(
  `Slides: ${ast.slides.length} | Theme: ${compiled.theme.id} | Live DOM: ${domReport.ran ? "YES" : "SKIPPED"} | Errors: ${errors.length} | Warnings: ${warns.length}`
);
if (domReport.ran && domReport.slides?.length) {
  console.log(`Heights (max 720px): ${domReport.slides.map((s: any) => `${s.label}:${s.heightPx}px`).join(", ")}`);
}
if (screenshotsDir) {
  console.log(`Screenshots saved to: ${screenshotsDir}`);
}

if (diagnostics.length === 0) {
  console.log("PASS: Zero errors and zero warnings.");
  process.exit(0);
}

console.log("");
for (const d of diagnostics) {
  console.log(`[${d.severity}] ${d.code} @ ${d.location}`);
  console.log(`  Issue : ${d.message}`);
  console.log(`  Fix   : ${d.fix}`);
}

process.exit(errors.length > 0 ? 1 : 0);
