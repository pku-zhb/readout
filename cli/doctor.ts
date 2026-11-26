#!/usr/bin/env bun
/**
 * Readout Doctor — objective render validator for Readout Markdown notes.
 *
 *   1. Syntax (strict DSL contract): frontmatter, directives, layouts, block/chart schemas.
 *   2. Live layout: renders the Readout inside running Obsidian (with bundled Plotly), runs
 *      the shared auto-fit / auto-continuation pass, and checks remaining overflow, chart
 *      label/legend/line collisions, missing vault images, and minimum legibility.
 *
 * The Doctor checks render problems only; it enforces no writing style or content rules.
 * A live check that cannot run is an ERROR unless `--static-only` is passed explicitly.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import stylesCss from "../styles.css" with { type: "text" };
import { BUILD_ID } from "../src/core/build-info";
import { compileReadout, type CompiledReadout } from "../src/core/compiler";
import { buildStandaloneHtml } from "../src/obsidian/exporter";
import { drawChart } from "../src/core/draw";
import { fitPages, measurePages, overflowDiagnostics, type PageMeasure } from "../src/core/limits";
import { ensureBuiltinsRegistered, parseReadout } from "../src/core/parser";
import { renderComponentReference } from "../src/core/reference";
import { generateShowcaseReadout } from "../src/core/showcase";
import { CUSTOM_THEMES_DIR, registerCustomTheme } from "../src/core/themes";
import type { Diagnostic } from "../src/core/types";

const USAGE = `Usage: doctor <readout.md> [options]

Options:
  --static-only        Skip the live Obsidian layout check (reported as SKIPPED, not an error)
  --screenshots <dir>  Also export 1280x720 PNGs of every rendered page to <dir>
  --vault <name>       Obsidian vault name (default: folder that contains .obsidian)
  --json               Machine-readable output
  --inline             Inline the required chart engines in exported HTML for offline use
  --export-html <file> Export standalone HTML headlessly (chromeless + pinned chart CDN by default) and exit
  --with-toolbar       Keep the interactive toolbar and outline sidebar when using --export-html
  --storyline          Print page-by-page outline (layout and titles) and exit
  --reference          Print the component reference (themes, layouts, blocks, charts)
  --showcase [file]    Generate an all-styles showcase Readout (.md) to [file] or stdout
  --theme <id>         Theme id for --showcase (default: light)
  --version            Print the Doctor build id

Exit codes: 0 no errors, 1 render errors found, 2 usage or file error.`;

const args = process.argv.slice(2);
ensureBuiltinsRegistered();

if (args.includes("--help") || args.includes("-h")) {
  console.log(USAGE);
  process.exit(0);
}
if (args.includes("--version")) {
  console.log(BUILD_ID);
  process.exit(0);
}
if (args.includes("--reference")) {
  console.log(renderComponentReference());
  process.exit(0);
}

const VALUE_FLAGS = new Set(["--screenshots", "--vault", "--theme", "--export-html"]);
function flagValue(flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}
const positional = args.filter((a, i) => !a.startsWith("-") && !VALUE_FLAGS.has(args[i - 1] ?? ""));

if (args.includes("--showcase")) {
  const md = generateShowcaseReadout({ theme: flagValue("--theme") || "light" });
  const outArg = positional[0];
  if (outArg) {
    const outPath = resolve(outArg);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, md, "utf8");
    console.log(`Generated Readout style showcase: ${outPath}`);
  } else {
    process.stdout.write(md);
  }
  process.exit(0);
}

const staticOnly = args.includes("--static-only");
const jsonMode = args.includes("--json");
const storylineMode = args.includes("--storyline");
const exportHtmlPath = flagValue("--export-html") ? resolve(flagValue("--export-html")!) : null;
const withToolbar = args.includes("--with-toolbar");
const screenshotsDir = flagValue("--screenshots") ? resolve(flagValue("--screenshots")!) : null;

if (positional.length !== 1) {
  console.error(USAGE);
  process.exit(2);
}
const readoutPath = resolve(positional[0]);
if (!existsSync(readoutPath)) {
  console.error(`ERROR: File not found: ${readoutPath}`);
  process.exit(2);
}

function findVaultRoot(start: string): string | null {
  let dir = dirname(start);
  while (true) {
    if (existsSync(join(dir, ".obsidian"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

const diagnostics: Diagnostic[] = [];
const vaultRoot = findVaultRoot(readoutPath);
const vaultName = flagValue("--vault") || (vaultRoot ? basename(vaultRoot) : null);

// Custom vault themes (read configured folder from plugin data.json when available)
if (vaultRoot) {
  let themesRel = CUSTOM_THEMES_DIR;
  const dataJsonPath = join(vaultRoot, ".obsidian/plugins/readout/data.json");
  if (existsSync(dataJsonPath)) {
    try {
      const cfg = JSON.parse(readFileSync(dataJsonPath, "utf8"));
      if (typeof cfg?.customThemesFolder === "string" && cfg.customThemesFolder.trim()) {
        themesRel = cfg.customThemesFolder.trim();
      }
    } catch {
      // ignore invalid plugin settings json
    }
  }
  const themesDir = join(vaultRoot, themesRel);
  if (existsSync(themesDir)) {
    for (const f of readdirSync(themesDir).filter((n) => n.endsWith(".json"))) {
      try {
        registerCustomTheme(JSON.parse(readFileSync(join(themesDir, f), "utf8")));
      } catch (e: any) {
        diagnostics.push({
          severity: "ERROR",
          code: "BAD_CUSTOM_THEME",
          location: `${themesRel}/${f}`,
          message: String(e?.message || e),
          fix: "Fix the theme JSON (it needs a string `id`).",
        });
      }
    }
  }
}

const raw = readFileSync(readoutPath, "utf8");
const ast = parseReadout(raw);

if (storylineMode) {
  console.log(`=== Storyline: ${basename(readoutPath)} (${ast.pages.length} pages, theme ${ast.themeId}) ===`);
  for (const pg of ast.pages) {
    let headline = pg.title || "";
    if (!headline) {
      const firstBlock = pg.slots.flat().find((it) => it.kind === "block" && (it.blockType === "cover" || it.blockType === "section"));
      if (firstBlock && firstBlock.kind === "block") headline = String(firstBlock.parsed?.title || "");
    }
    console.log(`${pg.label.padEnd(3)} [${pg.layoutId}] ${headline || "(no title)"}`);
    if (pg.takeaway) {
      const tag = pg.takeaway.tag ? `[${pg.takeaway.tag}] ` : "";
      console.log(`    ↳ ${tag}${pg.takeaway.text}`);
    }
  }
  process.exit(0);
}

const compiled = compileReadout(ast);
diagnostics.push(...compiled.diagnostics);

function inlineLocalImages(comp: CompiledReadout, mdPath: string, vRoot: string | null): CompiledReadout {
  const mimeFor = (ext: string) => {
    const e = ext.toLowerCase();
    if (e === "png") return "image/png";
    if (e === "jpg" || e === "jpeg") return "image/jpeg";
    if (e === "webp") return "image/webp";
    if (e === "gif") return "image/gif";
    if (e === "svg") return "image/svg+xml";
    return "application/octet-stream";
  };
  const findFile = (rawSrc: string): string | null => {
    const cleaned = rawSrc.replace(/^\.\//, "");
    const candidates = [
      resolve(dirname(mdPath), cleaned),
      ...(vRoot ? [join(vRoot, cleaned), join(vRoot, "05 Obsidian/Attachment", basename(cleaned))] : []),
    ];
    for (const c of candidates) {
      if (existsSync(c)) return c;
    }
    return null;
  };
  const cache = new Map<string, string>();
  const pagesHtml = comp.pagesHtml.map((html) => {
    let out = html;
    for (const m of html.matchAll(/<img\b[^>]*data-ro-src="([^"]+)"[^>]*>/g)) {
      const rawSrc = m[1];
      if (/^(?:https?:\/\/|data:)/i.test(rawSrc)) continue;
      let dataUrl = cache.get(rawSrc);
      if (dataUrl === undefined) {
        const found = findFile(rawSrc);
        if (found) {
          const ext = found.split(".").pop() || "";
          dataUrl = `data:${mimeFor(ext)};base64,${readFileSync(found).toString("base64")}`;
          cache.set(rawSrc, dataUrl);
        } else {
          cache.set(rawSrc, "");
          continue;
        }
      }
      if (!dataUrl) continue;
      const updated = m[0].includes("src=")
        ? m[0].replace(/\bsrc="[^"]*"/, `src="${dataUrl}"`)
        : m[0].replace(/<img\b/, `<img src="${dataUrl}"`);
      out = out.replace(m[0], updated);
    }
    return out;
  });
  return { ...comp, pagesHtml };
}

if (exportHtmlPath) {
  const syntaxErrors = diagnostics.filter((d) => d.severity === "ERROR");
  if (syntaxErrors.length > 0) {
    for (const d of syntaxErrors) {
      console.error(`[ERROR] ${d.code} @ ${d.location}: ${d.message}`);
    }
    process.exit(1);
  }
  const title = basename(readoutPath).replace(/\.md$/i, "");
  const withImgs = inlineLocalImages(compiled, readoutPath, vaultRoot);
  function engineFile(name: string): string {
    const candidates = [
      vaultRoot && join(vaultRoot, ".obsidian/plugins/readout", name),
      resolve(import.meta.dir, "..", name), resolve(import.meta.dir, name),
    ];
    const file = candidates.find((p): p is string => !!p && existsSync(p));
    if (!file) throw new Error("Offline export needs the installed Readout engine " + name);
    return readFileSync(file, "utf8");
  }
  const embed = args.includes("--inline") ? {
    inline: withImgs.charts.some(c => !c.spec.option) ? engineFile("plotly.min.js") : "",
    echarts: withImgs.charts.some(c => c.spec.option) ? engineFile("echarts.min.js") : "",
  } : { cdn: true as const };
  const html = buildStandaloneHtml(title, withImgs, stylesCss, embed, { chromeless: !withToolbar });
  mkdirSync(dirname(exportHtmlPath), { recursive: true });
  writeFileSync(exportHtmlPath, html, "utf8");
  console.log(`Exported Readout HTML (${withToolbar ? "with toolbar" : "chromeless"}, ${withImgs.pagesHtml.length} pages): ${exportHtmlPath}`);
  process.exit(0);
}

type LiveStatus = { state: "passed" | "skipped" | "failed"; reason?: string };
let live: LiveStatus = { state: "skipped", reason: "--static-only" };
let livePages: PageMeasure[] = [];
let pluginBuild: string | null = null;
let shotCount = 0;

function obsidianRunning(): boolean {
  try {
    execFileSync("pgrep", ["-x", "Obsidian"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function writeProbePayload(): string {
  const charts = compiled.charts.map((c) => ({
    domId: c.domId,
    pageLabel: c.pageLabel,
    slotIndex: c.slotIndex,
    ...c.spec,
    data: c.spec.data,
    layout: c.spec.layout,
    config: c.spec.config,
  }));
  const payload = {
    css: stylesCss,
    cssVars: compiled.cssVarsStyle,
    pagesHtml: compiled.pagesHtml,
    charts,
    shotDir: screenshotsDir,
    readoutRelPath: vaultRoot ? relative(vaultRoot, readoutPath).replace(/\\/g, "/") : "",
  };
  const filePath = join(tmpdir(), `readout-doctor-${process.pid}-${Date.now()}.json`);
  writeFileSync(filePath, JSON.stringify(payload), "utf8");
  return filePath;
}

function buildEvalScript(payloadPath: string): string {
  // Plain JS evaluated inside Obsidian. Reads large payload from temp file to avoid CLI ARG_MAX limits.
  return `(async () => {
  const fs = require("fs");
  const path = require("path");
  const plugin = app.plugins.plugins["readout"];
  if (!plugin || !plugin.api || typeof plugin.api.ensurePlotly !== "function") {
    return JSON.stringify({ ok: false, reason: "readout plugin is not enabled in this vault, or it is older than this Doctor" });
  }
  const fitPages = ${fitPages.toString()};
  const measurePages = ${measurePages.toString()};
  const P = JSON.parse(fs.readFileSync(${JSON.stringify(payloadPath)}, "utf8"));
  const css = P.css;
  const cssVars = P.cssVars;
  const pagesHtml = P.pagesHtml;
  const charts = P.charts;
  let Plotly, ec;
  try {
    if (charts.some(c => !c.option)) Plotly = await plugin.api.ensurePlotly();
    if (charts.some(c => c.option)) ec = await plugin.api.ensureECharts();
  } catch (e) {
    return JSON.stringify({ok:false, reason:"Bundled chart engine failed to load: " + String(e)});
  }
  const draw = ${drawChart.toString()};
  const shotDir = P.shotDir;
  const readoutRelPath = P.readoutRelPath;

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;width:1280px;pointer-events:none;z-index:-1;";
  const st = document.createElement("style");
  st.textContent = css;
  host.appendChild(st);
  const root = document.createElement("div");
  root.className = "ro-view-root ro-doctor-probe";
  root.setAttribute("style", cssVars + "; --ro-scale: 1;");
  root.innerHTML = pagesHtml.map(function (h) { return '<div class="ro-page-shell" style="width:1280px;height:auto;">' + h + "</div>"; }).join("\\n");
  host.appendChild(root);
  document.body.appendChild(host);

  const missingImages = [];
  const resolvedImageFiles = {};
  const imgs = Array.from(root.querySelectorAll("img[data-ro-src]"));
  for (const img of imgs) {
    const rawSrc = (img.getAttribute("data-ro-src") || "").trim();
    if (!rawSrc || /^(?:https?:\\/\\/|data:)/i.test(rawSrc)) continue;
    const direct = app.vault.getAbstractFileByPath(rawSrc);
    const tfile = (direct && direct.extension !== undefined) ? direct : app.metadataCache.getFirstLinkpathDest(rawSrc, readoutRelPath);
    const pageLabel = (img.closest("section.ro-page") && img.closest("section.ro-page").getAttribute("data-page")) || "Page";
    if (!tfile) {
      missingImages.push({ pageLabel: pageLabel, src: rawSrc });
    } else {
      img.src = app.vault.getResourcePath(tfile);
      resolvedImageFiles[rawSrc] = tfile.path;
    }
  }

  const overlaps = function (A, B, min) {
    const xo = Math.min(A.right, B.right) - Math.max(A.left, B.left);
    const yo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    return xo > min && yo > min ? { xo: Math.round(xo), yo: Math.round(yo) } : null;
  };
  const box = function (el) { const r = el.getBoundingClientRect(); return { text: (el.textContent || "").trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };

  const chartResults = [];
  const fontIssues = [];
  try {
    for (const ch of charts) {
      const el = root.querySelector("#" + ch.domId);
      if (!el) continue;
      let err = null;
      try { await draw(el, ch, Plotly, ec); if(ch.option && !el.querySelector("svg path,svg rect,svg text")) throw new Error("ECharts SVG is empty"); } catch (e) { err = String(e && e.message || e); }
      const svgRect = el.getBoundingClientRect();
      const legItems = Array.from(el.querySelectorAll("g.legend g.traces")).map(box).filter(function (x) { return x.w > 0 && x.h > 0; });
      const legOverlaps = [];
      for (let a = 0; a < legItems.length; a++) for (let b = a + 1; b < legItems.length; b++) {
        const o = overlaps(legItems[a], legItems[b], 2.5);
        if (o) legOverlaps.push({ a: legItems[a].text, b: legItems[b].text, xOverlap: o.xo });
      }
      const legEl = el.querySelector("g.legend");
      const plotEl = el.querySelector("g.bglayer rect.bg, .nsewdrag");
      let legPlotOverlap = 0;
      if (legEl && plotEl) {
        const L = legEl.getBoundingClientRect(), P = plotEl.getBoundingClientRect();
        if (L.width > 0 && P.width > 0) legPlotOverlap = Math.max(0, Math.round(Math.min(L.bottom, P.bottom) - Math.max(L.top, P.top)));
      }
      const labels = Array.from(el.querySelectorAll(ch.option ? "svg text" : "g.bartext text, g.textpoint text, g.annotation-text-g")).map(box).filter(function (x) { return x.text.length > 0 && x.w > 1 && x.h > 1; });
      const dataOverlaps = [];
      for (let a = 0; a < labels.length; a++) for (let b = a + 1; b < labels.length; b++) {
        const o = overlaps(labels[a], labels[b], 3);
        if (o) dataOverlaps.push({ a: labels[a].text, b: labels[b].text, xOverlap: o.xo, yOverlap: o.yo });
      }
      const edgeClips = [];
      if (svgRect.width > 0) for (const dl of labels) {
        if (svgRect.top - dl.top > 4) edgeClips.push({ edge: "top", item: dl.text, px: Math.round(svgRect.top - dl.top) });
        if (dl.bottom - svgRect.bottom > 4) edgeClips.push({ edge: "bottom", item: dl.text, px: Math.round(dl.bottom - svgRect.bottom) });
        if (svgRect.left - dl.left > 4) edgeClips.push({ edge: "left", item: dl.text, px: Math.round(svgRect.left - dl.left) });
        if (dl.right - svgRect.right > 4) edgeClips.push({ edge: "right", item: dl.text, px: Math.round(dl.right - svgRect.right) });
      }
      // Check data labels colliding with horizontal/vertical reference lines or scatter line paths (sample points along path)
      const elemOverlaps = [];
      const barLabels = Array.from(el.querySelectorAll("g.bartext text")).map(box).filter(function (x) { return x.text.length > 0 && x.w > 1 && x.h > 1; });
      const linePaths = Array.from(el.querySelectorAll("g.scatterlayer path.js-line, g.shapelayer path"));
      for (const lp of linePaths) {
        if (typeof lp.getTotalLength !== "function" || typeof lp.getPointAtLength !== "function") continue;
        const len = lp.getTotalLength();
        if (!len || len < 10) continue;
        const ctm = lp.getScreenCTM && lp.getScreenCTM();
        if (!ctm) continue;
        const samples = Math.min(48, Math.max(8, Math.ceil(len / 18)));
        for (let s = 0; s <= samples; s++) {
          const pt = lp.getPointAtLength((len * s) / samples);
          const sx = pt.x * ctm.a + pt.y * ctm.c + ctm.e;
          const sy = pt.x * ctm.b + pt.y * ctm.d + ctm.f;
          for (const bl of barLabels) {
            if (sx > bl.left + 2 && sx < bl.right - 2 && sy > bl.top + 2 && sy < bl.bottom - 2) {
              elemOverlaps.push({ label: bl.text, kind: lp.classList.contains("js-line") ? "line" : "shape" });
              break;
            }
          }
          if (elemOverlaps.length >= 2) break;
        }
        if (elemOverlaps.length >= 2) break;
      }
      const tiltedTicks = Array.from(el.querySelectorAll(".xtick text, .ytick text")).filter(function (t) { return (t.getAttribute("transform") || "").indexOf("rotate") >= 0; }).length;
      const deformedBars = Array.from(el.querySelectorAll("g.bartext")).filter(function (t) { const tr = t.getAttribute("transform") || ""; return tr.indexOf("rotate") >= 0 || /scale\\(0\\.[0-7]/.test(tr); }).length;
      chartResults.push({ engine: ch.option ? "echarts" : "plotly", pageLabel: ch.pageLabel, slotIndex: ch.slotIndex, err: err, legOverlaps: legOverlaps, legPlotOverlap: legPlotOverlap, dataOverlaps: dataOverlaps, edgeClips: edgeClips.slice(0, 4), elemOverlaps: elemOverlaps, tiltedTicks: tiltedTicks, deformedBars: deformedBars });
    }
    fitPages(root);
    var pages = measurePages(root);
    // Minimum legibility check across rendered workspace text (excluding chart SVGs)
    for (const sec of Array.from(root.querySelectorAll("section.ro-page"))) {
      const pLabel = sec.getAttribute("data-page") || "Page";
      const ws = sec.querySelector(".ro-workspace");
      if (!ws) continue;
      for (const el of Array.from(ws.querySelectorAll("p, li, td, th, span, div"))) {
        if (el.closest(".ro-plot, svg") || el.children.length > 0) continue;
        const txt = (el.textContent || "").trim();
        if (!txt) continue;
        const fsPx = parseFloat(window.getComputedStyle(el).fontSize || "14");
        if (fsPx > 0 && fsPx < 9.5) {
          fontIssues.push({ pageLabel: pLabel, fontSize: Math.round(fsPx * 10) / 10, sample: txt.slice(0, 24) });
          break;
        }
      }
    }
  } finally {
    if(ec) for(const el of root.querySelectorAll(".ro-plot")) ec.getInstanceByDom(el)?.dispose();
    host.remove();
  }

  let shotError = null;
  let shotCount = 0;
  if (shotDir) {
    try {
      let remote = null;
      try { remote = require("@electron/remote"); } catch (e) {}
      if (!remote) { try { remote = require("electron").remote; } catch (e) {} }
      if (!remote || !remote.BrowserWindow) throw new Error("Electron remote BrowserWindow is not available in this Obsidian build");
      const plotlyFile = path.join(app.vault.adapter.basePath, plugin.api.plotlyPath());
      const shotPagesHtml = pagesHtml.map(function (h) {
        return h.replace(/<img\\b[^>]*data-ro-src="([^"]+)"[^>]*>/g, function (tag, src) {
          const rel = resolvedImageFiles[src];
          if (!rel) return tag;
          const abs = "file://" + encodeURI(path.join(app.vault.adapter.basePath, rel));
          return tag.indexOf(" src=") >= 0 ? tag.replace(/ src="[^"]*"/, ' src="' + abs + '"') : tag.replace("<img ", '<img src="' + abs + '" ');
        });
      });
      const ecFile = ec ? path.join(app.vault.adapter.basePath, plugin.api.echartsPath()) : null;
      const ecTag = ecFile ? "<script src='file://" + encodeURI(ecFile) + "'></script>" : "";
      const page = "<!DOCTYPE html><html><head><meta charset='utf-8'>" + ecTag + "<script src='file://" + encodeURI(plotlyFile) + "'><\\/script><style>html,body{margin:0;padding:0;width:1280px;height:720px;overflow:hidden;}" + css + ".ro-page-shell{display:none;width:1280px;height:720px;box-shadow:none;border-radius:0;}.ro-page-shell.is-current{display:block;}.ro-page{transform:none !important;}</style></head><body><div class='ro-view-root' style='" + cssVars + ";--ro-scale:1;'>" + shotPagesHtml.map(function (h, i) { return "<div class='ro-page-shell" + (i === 0 ? " is-current" : "") + "'>" + h + "</div>"; }).join("") + "</div><script>const C=" + JSON.stringify(charts).replace(/<\\//g, "<\\\\/") + ";const fitPages=" + fitPages.toString() + ";window.onload=async()=>{for(const c of C){const e=document.getElementById(c.domId);if(e)await (" + draw.toString() + ")(e,c,window.Plotly,window.echarts);}fitPages(document.body);window.__totalPages=document.querySelectorAll('.ro-page-shell').length;window.__ready=true;};<\\/script></body></html>";
      fs.mkdirSync(shotDir, { recursive: true });
      const tmpHtml = path.join(shotDir, "__render.html");
      fs.writeFileSync(tmpHtml, page);
      const win = new remote.BrowserWindow({ show: false, width: 1280, height: 720, useContentSize: true, webPreferences: { offscreen: true } });
      try {
        await win.loadURL("file://" + encodeURI(tmpHtml));
        for (let t = 0; t < 100; t++) {
          if (await win.webContents.executeJavaScript("window.__ready === true")) break;
          await new Promise(function (r) { setTimeout(r, 100); });
        }
        const totalRendered = await win.webContents.executeJavaScript("window.__totalPages || 0");
        for (let i = 0; i < totalRendered; i++) {
          await win.webContents.executeJavaScript("document.querySelectorAll('.ro-page-shell').forEach(function(e,k){e.classList.toggle('is-current',k===" + i + ");});window.dispatchEvent(new Event('resize'));");
          await new Promise(function (r) { setTimeout(r, 250); });
          const img = await win.webContents.capturePage();
          fs.writeFileSync(path.join(shotDir, "P" + String(i + 1).padStart(2, "0") + ".png"), img.toPNG());
          shotCount++;
        }
      } finally {
        win.destroy();
        try { fs.unlinkSync(tmpHtml); } catch (e) {}
      }
    } catch (e) {
      shotError = String(e && e.message || e);
    }
  }

  return JSON.stringify({ ok: true, pluginBuild: plugin.api.buildId || null, pages: pages, chartResults: chartResults, missingImages: missingImages, fontIssues: fontIssues, shotError: shotError, shotCount: shotCount });
})()`;
}

function chartDiagnostics(c: any): Diagnostic[] {
  const loc = `${c.pageLabel} S${c.slotIndex}`;
  const out: Diagnostic[] = [];
  const err = (code: string, message: string, fix: string) => out.push({ severity: "ERROR", code, location: loc, message, fix });
  if (c.err) err(c.engine === "echarts" ? "ECHARTS_ERR" : "PLOTLY_ERR", c.err, "Fix chart numeric arrays or YAML schema.");
  if (c.legOverlaps?.length) {
    const o = c.legOverlaps[0];
    err("LEGEND_OVERLAP", `Legend items overlap (${o.a} vs ${o.b}: ${o.xOverlap}px).`, "Use a wider chart slot or adjust legend layout.");
  }
  if (c.legPlotOverlap > 2) err("LEGEND_PLOT_OVERLAP", `Legend overlaps plot area by ${c.legPlotOverlap}px.`, "Raise chart `height` or use a wider slot.");
  if (c.dataOverlaps?.length) {
    const d = c.dataOverlaps[0];
    err("DATA_LABEL_OVERLAP", `Data labels collide (${d.a} vs ${d.b}: ${d.xOverlap}×${d.yOverlap}px).`, "Adjust `yRange` / `y2Range`, `pos`, or use a wider chart slot.");
  }
  if (c.elemOverlaps?.length) {
    const e = c.elemOverlaps[0];
    err("LABEL_ELEMENT_OVERLAP", `Bar label "${e.label}" overlaps a chart ${e.kind}.`, "Adjust `yRange` / `y2Range` or reference line placement to separate bands.");
  }
  if (c.edgeClips?.length) {
    const cl = c.edgeClips[0];
    err("SVG_EDGE_CLIP", `Label "${cl.item}" clips past ${cl.edge} edge by ${cl.px}px.`, "Expand the corresponding axis range or increase slot width.");
  }
  if (c.tiltedTicks > 0) err("TILTED_TICKS", `${c.tiltedTicks} rotated tick label(s).`, "Break tick labels across lines with `<br>` or use a wider chart slot.");
  if (c.deformedBars > 0) err("DEFORMED_BARTEXT", `${c.deformedBars} shrunk or rotated bar label(s).`, "Use a wider chart slot or switch to a horizontal bar layout.");
  return out;
}

if (!staticOnly) {
  if (!obsidianRunning()) {
    live = { state: "failed", reason: "Obsidian is not running" };
  } else if (!vaultName) {
    live = { state: "failed", reason: "file is not inside an Obsidian vault; pass --vault <name>" };
  } else {
    let payloadPath: string | null = null;
    try {
      payloadPath = writeProbePayload();
      const timeoutSec = screenshotsDir ? 120 : 45;
      const rawOut = execFileSync("obsidian-safe", ["eval", `vault=${vaultName}`, `code=${buildEvalScript(payloadPath)}`], {
        encoding: "utf8",
        timeout: (timeoutSec + 15) * 1000,
        env: { ...process.env, OBSIDIAN_SAFE_TIMEOUT: String(timeoutSec) },
        maxBuffer: 32 * 1024 * 1024,
      }).trim();
      const jsonStart = rawOut.indexOf("{");
      if (jsonStart < 0) throw new Error(`unexpected eval output: ${rawOut.slice(0, 200)}`);
      const report = JSON.parse(rawOut.slice(jsonStart));
      if (!report.ok) {
        live = { state: "failed", reason: report.reason };
      } else {
        live = { state: "passed" };
        pluginBuild = report.pluginBuild;
        livePages = report.pages || [];
        shotCount = report.shotCount || 0;
        diagnostics.push(...overflowDiagnostics(livePages));
        for (const c of report.chartResults || []) diagnostics.push(...chartDiagnostics(c));
        for (const mi of report.missingImages || []) {
          diagnostics.push({
            severity: "ERROR",
            code: "MISSING_IMAGE",
            location: mi.pageLabel || "Page",
            message: `Image "${mi.src}" was not found in the vault.`,
            fix: "Check the vault-relative path or attachment filename in `block:image`.",
          });
        }
        for (const fi of report.fontIssues || []) {
          diagnostics.push({
            severity: "ERROR",
            code: "FONT_TOO_SMALL",
            location: fi.pageLabel || "Page",
            message: `Rendered text "${fi.sample}" fell to ${fi.fontSize}px (below 9.5px legibility floor).`,
            fix: "Use a layout with a wider slot or check custom theme overrides.",
          });
        }
        if (screenshotsDir && report.shotError) {
          diagnostics.push({
            severity: "ERROR",
            code: "SCREENSHOT_FAILED",
            location: "Doctor",
            message: report.shotError,
            fix: "Rerun without --screenshots, or check the Obsidian developer console.",
          });
        }
        if (BUILD_ID !== "dev" && pluginBuild && pluginBuild !== BUILD_ID) {
          diagnostics.push({
            severity: "WARN",
            code: "BUILD_MISMATCH",
            location: "Doctor",
            message: `Doctor ${BUILD_ID} differs from the installed plugin ${pluginBuild}; results may not match what Obsidian shows.`,
            fix: "Redeploy readout so the plugin and the skill come from the same commit.",
          });
        }
      }
    } catch (e: any) {
      const status = e?.status;
      const detail = String(e?.stderr || e?.message || e).trim().split("\n")[0];
      live = { state: "failed", reason: status === 124 ? "obsidian-safe eval timed out" : `eval failed: ${detail}` };
    } finally {
      if (payloadPath) {
        try {
          unlinkSync(payloadPath);
        } catch {
          // ignore
        }
      }
    }
  }
  if (live.state === "failed") {
    diagnostics.push({
      severity: "ERROR",
      code: "LIVE_DOM_UNAVAILABLE",
      location: "Doctor",
      message: `Live layout check did not run: ${live.reason}.`,
      fix: "Open Obsidian with the readout plugin enabled and rerun, or pass --static-only to accept a static-only check explicitly.",
    });
  }
}

const errors = diagnostics.filter((d) => d.severity === "ERROR");
const warns = diagnostics.filter((d) => d.severity === "WARN");
const infos = diagnostics.filter((d) => d.severity === "INFO");
const exitCode = errors.length > 0 ? 1 : 0;

if (jsonMode) {
  console.log(
    JSON.stringify(
      {
        file: readoutPath,
        doctorBuild: BUILD_ID,
        pluginBuild,
        pages: ast.pages.length,
        renderedPages: livePages.length || ast.pages.length,
        theme: compiled.theme.id,
        live,
        errors: errors.length,
        warnings: warns.length,
        infos: infos.length,
        diagnostics,
        pageHeights: livePages,
        screenshots: screenshotsDir ? { dir: screenshotsDir, count: shotCount } : null,
      },
      null,
      2
    )
  );
  process.exit(exitCode);
}

const liveText =
  live.state === "passed" ? "YES" : live.state === "skipped" ? `SKIPPED (${live.reason})` : `FAILED (${live.reason})`;
console.log(`=== Readout Doctor: ${basename(readoutPath)} ===`);
console.log(`Doctor ${BUILD_ID} | Plugin ${pluginBuild ?? "n/a"} | Source Pages ${ast.pages.length}${livePages.length && livePages.length !== ast.pages.length ? ` → Rendered ${livePages.length}` : ""} | Theme ${compiled.theme.id}`);
console.log(`Live layout: ${liveText}`);
if (livePages.length) {
  console.log(`Heights (max 720px): ${livePages.map((p) => `${p.label}:${p.heightPx}px`).join(", ")}`);
}
if (screenshotsDir && live.state === "passed") console.log(`Screenshots: ${shotCount} PNG(s) in ${screenshotsDir}`);
console.log(`Errors: ${errors.length} | Warnings: ${warns.length}${infos.length ? ` | Info: ${infos.length}` : ""}`);

if (diagnostics.length === 0) {
  console.log("PASS");
  process.exit(0);
}
console.log("");
for (const d of diagnostics) {
  console.log(`[${d.severity}] ${d.code} @ ${d.location}`);
  console.log(`  Issue : ${d.message}`);
  console.log(`  Fix   : ${d.fix}`);
}
if (exitCode === 0) console.log("\nPASS");
process.exit(exitCode);
