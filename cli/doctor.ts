#!/usr/bin/env bun
/**
 * IB Deck Doctor — validates an ib-deck Markdown deck.
 *
 *   1. Syntax (strict DSL contract): frontmatter, directives, layouts, block/chart schemas.
 *   2. Style (optional preferences): rules from `authoring/lint.json` next to the deployed skill.
 *   3. Live layout: renders the deck inside the running Obsidian (bundled Plotly from the
 *      ib-deck plugin) and checks slide overflow plus chart label/legend collisions.
 *
 * A live check that cannot run is an ERROR unless `--static-only` is passed explicitly.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import stylesCss from "../styles.css" with { type: "text" };
import { BUILD_ID } from "../src/core/build-info";
import { compileDeck } from "../src/core/compiler";
import { measureSlides, overflowDiagnostics, type SlideMeasure } from "../src/core/limits";
import { ensureBuiltinsRegistered, parseDeck } from "../src/core/parser";
import { renderComponentReference } from "../src/core/reference";
import { lintStyle, STYLE_RULE_KEYS, type StyleRules } from "../src/core/style";
import { CUSTOM_THEMES_DIR, registerCustomTheme } from "../src/core/themes";
import type { Diagnostic } from "../src/core/types";

const USAGE = `Usage: doctor <deck.md> [options]

Options:
  --static-only        Skip the live Obsidian layout check (reported as SKIPPED, not an error)
  --screenshots <dir>  Also export 1280x720 PNGs of every slide to <dir>
  --style <file>       Style rules JSON (default: <skill>/authoring/lint.json if present)
  --no-style           Disable style rules
  --vault <name>       Obsidian vault name (default: folder that contains .obsidian)
  --json               Machine-readable output
  --reference          Print the component reference (themes, layouts, blocks, charts)
  --version            Print the Doctor build id

Exit codes: 0 no errors, 1 errors found, 2 usage or file error.`;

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
if (args.includes("--reference") || args.includes("--catalog")) {
  console.log(renderComponentReference());
  process.exit(0);
}

const VALUE_FLAGS = new Set(["--screenshots", "--style", "--vault"]);
function flagValue(flag: string): string | undefined {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
}
const positional = args.filter((a, i) => !a.startsWith("-") && !VALUE_FLAGS.has(args[i - 1] ?? ""));

const staticOnly = args.includes("--static-only");
const jsonMode = args.includes("--json");
const screenshotsDir = flagValue("--screenshots") ? resolve(flagValue("--screenshots")!) : null;

if (positional.length !== 1) {
  console.error(USAGE);
  process.exit(2);
}
const deckPath = resolve(positional[0]);
if (!existsSync(deckPath)) {
  console.error(`ERROR: File not found: ${deckPath}`);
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
const vaultRoot = findVaultRoot(deckPath);
const vaultName = flagValue("--vault") || (vaultRoot ? basename(vaultRoot) : null);

// Custom vault themes, same source as the plugin
if (vaultRoot) {
  const themesDir = join(vaultRoot, CUSTOM_THEMES_DIR);
  if (existsSync(themesDir)) {
    for (const f of readdirSync(themesDir).filter((n) => n.endsWith(".json"))) {
      try {
        registerCustomTheme(JSON.parse(readFileSync(join(themesDir, f), "utf8")));
      } catch (e: any) {
        diagnostics.push({
          severity: "ERROR",
          code: "BAD_CUSTOM_THEME",
          location: `${CUSTOM_THEMES_DIR}/${f}`,
          message: String(e?.message || e),
          fix: "Fix the theme JSON (it needs a string `id`).",
        });
      }
    }
  }
}

// Style rules (user preferences)
let stylePath: string | null = null;
let styleRules: StyleRules | null = null;
if (!args.includes("--no-style")) {
  const candidate = flagValue("--style")
    ? resolve(flagValue("--style")!)
    : join(import.meta.dir, "..", "authoring", "lint.json");
  if (existsSync(candidate)) {
    stylePath = candidate;
    try {
      const raw = JSON.parse(readFileSync(candidate, "utf8"));
      const unknown = Object.keys(raw).filter((k) => !(STYLE_RULE_KEYS as readonly string[]).includes(k));
      if (unknown.length) {
        diagnostics.push({
          severity: "WARN",
          code: "STYLE_CONFIG_UNKNOWN_KEY",
          location: candidate,
          message: `Unknown style rule key(s): ${unknown.join(", ")}.`,
          fix: `Supported keys: ${STYLE_RULE_KEYS.join(", ")}.`,
        });
      }
      styleRules = raw;
    } catch (e: any) {
      diagnostics.push({
        severity: "ERROR",
        code: "STYLE_CONFIG_INVALID",
        location: candidate,
        message: String(e?.message || e),
        fix: "Fix the JSON syntax of the style rules file.",
      });
    }
  } else if (flagValue("--style")) {
    console.error(`ERROR: Style file not found: ${candidate}`);
    process.exit(2);
  }
}

const raw = readFileSync(deckPath, "utf8");
const ast = parseDeck(raw);
const compiled = compileDeck(ast);
diagnostics.push(...compiled.diagnostics);
if (styleRules) diagnostics.push(...lintStyle(ast, styleRules));

type LiveStatus = { state: "passed" | "skipped" | "failed"; reason?: string };
let live: LiveStatus = { state: "skipped", reason: "--static-only" };
let liveSlides: SlideMeasure[] = [];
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

function buildEvalScript(): string {
  const charts = compiled.charts.map((c) => ({
    domId: c.domId,
    slideLabel: c.slideLabel,
    slotIndex: c.slotIndex,
    data: c.spec.data,
    layout: c.spec.layout,
    config: c.spec.config,
  }));
  // Plain JS evaluated inside Obsidian. Keep it free of backticks.
  return `(async () => {
  const plugin = app.plugins.plugins["ib-deck"];
  if (!plugin || !plugin.api || typeof plugin.api.ensurePlotly !== "function") {
    return JSON.stringify({ ok: false, reason: "ib-deck plugin is not enabled in this vault, or it is older than this Doctor" });
  }
  let Plotly;
  try { Plotly = await plugin.api.ensurePlotly(); }
  catch (e) { return JSON.stringify({ ok: false, reason: "bundled Plotly failed to load: " + String(e && e.message || e) }); }

  const measureSlides = ${measureSlides.toString()};
  const css = ${JSON.stringify(stylesCss)};
  const cssVars = ${JSON.stringify(compiled.cssVarsStyle)};
  const slidesHtml = ${JSON.stringify(compiled.slidesHtml)};
  const charts = ${JSON.stringify(charts)};
  const shotDir = ${JSON.stringify(screenshotsDir)};

  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-20000px;top:0;width:1280px;pointer-events:none;z-index:-1;";
  const st = document.createElement("style");
  st.textContent = css;
  host.appendChild(st);
  const root = document.createElement("div");
  root.className = "ibd-view-root ibd-doctor-probe";
  root.setAttribute("style", cssVars + "; --ibd-scale: 1;");
  root.innerHTML = slidesHtml.map(function (h) { return '<div class="ibd-slide-shell" style="width:1280px;height:auto;">' + h + "</div>"; }).join("\\n");
  host.appendChild(root);
  document.body.appendChild(host);

  const overlaps = function (A, B, min) {
    const xo = Math.min(A.right, B.right) - Math.max(A.left, B.left);
    const yo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
    return xo > min && yo > min ? { xo: Math.round(xo), yo: Math.round(yo) } : null;
  };
  const box = function (el) { const r = el.getBoundingClientRect(); return { text: (el.textContent || "").trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };

  const chartResults = [];
  try {
    for (const ch of charts) {
      const el = root.querySelector("#" + ch.domId);
      if (!el) continue;
      let err = null;
      try { await Plotly.newPlot(el, ch.data, ch.layout, ch.config); } catch (e) { err = String(e && e.message || e); }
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
      const labels = Array.from(el.querySelectorAll("g.bartext text, g.textpoint text, g.annotation-text-g")).map(box).filter(function (x) { return x.text.length > 0 && x.w > 1 && x.h > 1; });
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
      const tiltedTicks = Array.from(el.querySelectorAll(".xtick text, .ytick text")).filter(function (t) { return (t.getAttribute("transform") || "").indexOf("rotate") >= 0; }).length;
      const deformedBars = Array.from(el.querySelectorAll("g.bartext")).filter(function (t) { const tr = t.getAttribute("transform") || ""; return tr.indexOf("rotate") >= 0 || /scale\\(0\\.[0-7]/.test(tr); }).length;
      chartResults.push({ slideLabel: ch.slideLabel, slotIndex: ch.slotIndex, err: err, legOverlaps: legOverlaps, legPlotOverlap: legPlotOverlap, dataOverlaps: dataOverlaps, edgeClips: edgeClips.slice(0, 4), tiltedTicks: tiltedTicks, deformedBars: deformedBars });
    }
    var slides = measureSlides(root);
  } finally {
    host.remove();
  }

  let shotError = null;
  let shotCount = 0;
  if (shotDir) {
    try {
      const fs = require("fs");
      const path = require("path");
      let remote = null;
      try { remote = require("@electron/remote"); } catch (e) {}
      if (!remote) { try { remote = require("electron").remote; } catch (e) {} }
      if (!remote || !remote.BrowserWindow) throw new Error("Electron remote BrowserWindow is not available in this Obsidian build");
      const plotlyFile = path.join(app.vault.adapter.basePath, plugin.api.plotlyPath());
      const page = "<!DOCTYPE html><html><head><meta charset='utf-8'><script src='file://" + encodeURI(plotlyFile) + "'><\\/script><style>html,body{margin:0;padding:0;width:1280px;height:720px;overflow:hidden;}" + css + ".ibd-slide-shell{display:none;width:1280px;height:720px;box-shadow:none;border-radius:0;}.ibd-slide-shell.is-current{display:block;}.ibd-slide{transform:none !important;}</style></head><body><div class='ibd-view-root' style='" + cssVars + ";--ibd-scale:1;'>" + slidesHtml.map(function (h, i) { return "<div class='ibd-slide-shell" + (i === 0 ? " is-current" : "") + "'>" + h + "</div>"; }).join("") + "</div><script>const C=" + JSON.stringify(charts).replace(/<\\//g, "<\\\\/") + ";window.onload=async()=>{for(const c of C){const e=document.getElementById(c.domId);if(e)await Plotly.newPlot(e,c.data,c.layout,c.config);}window.__ready=true;};<\\/script></body></html>";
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
        for (let i = 0; i < slidesHtml.length; i++) {
          await win.webContents.executeJavaScript("document.querySelectorAll('.ibd-slide-shell').forEach(function(e,k){e.classList.toggle('is-current',k===" + i + ");});window.dispatchEvent(new Event('resize'));");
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

  return JSON.stringify({ ok: true, pluginBuild: plugin.api.buildId || null, slides: slides, chartResults: chartResults, shotError: shotError, shotCount: shotCount });
})()`;
}

function chartDiagnostics(c: any): Diagnostic[] {
  const loc = `${c.slideLabel} S${c.slotIndex}`;
  const out: Diagnostic[] = [];
  const err = (code: string, message: string, fix: string) => out.push({ severity: "ERROR", code, location: loc, message, fix });
  if (c.err) err("PLOTLY_ERR", c.err, "Fix chart data.");
  if (c.legOverlaps?.length) {
    const o = c.legOverlaps[0];
    err("LEGEND_OVERLAP", `Legend items overlap (${o.a} vs ${o.b}: ${o.xOverlap}px).`, "Shorten series names.");
  }
  if (c.legPlotOverlap > 2) err("LEGEND_PLOT_OVERLAP", `Legend overlaps plot area by ${c.legPlotOverlap}px.`, "Shorten legend labels or raise `height`.");
  if (c.dataOverlaps?.length) {
    const d = c.dataOverlaps[0];
    err("DATA_LABEL_OVERLAP", `Data labels collide (${d.a} vs ${d.b}: ${d.xOverlap}×${d.yOverlap}px).`, "Expand `yRange` / `y2Range`, or shorten labels.");
  }
  if (c.edgeClips?.length) {
    const cl = c.edgeClips[0];
    err("SVG_EDGE_CLIP", `Label "${cl.item}" clips past ${cl.edge} edge by ${cl.px}px.`, "Expand the axis range.");
  }
  if (c.tiltedTicks > 0) err("TILTED_TICKS", `${c.tiltedTicks} rotated tick label(s).`, "Shorten category labels or break them with `<br>`.");
  if (c.deformedBars > 0) err("DEFORMED_BARTEXT", `${c.deformedBars} shrunk or rotated bar label(s).`, "Shorten bar text.");
  return out;
}

if (!staticOnly) {
  if (!obsidianRunning()) {
    live = { state: "failed", reason: "Obsidian is not running" };
  } else if (!vaultName) {
    live = { state: "failed", reason: "deck is not inside an Obsidian vault; pass --vault <name>" };
  } else {
    try {
      const timeoutSec = screenshotsDir ? 120 : 45;
      const rawOut = execFileSync("obsidian-safe", ["eval", `vault=${vaultName}`, `code=${buildEvalScript()}`], {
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
        liveSlides = report.slides || [];
        shotCount = report.shotCount || 0;
        diagnostics.push(...overflowDiagnostics(liveSlides));
        for (const c of report.chartResults || []) diagnostics.push(...chartDiagnostics(c));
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
            fix: "Redeploy ib-deck so the plugin and the skill come from the same commit.",
          });
        }
      }
    } catch (e: any) {
      const status = e?.status;
      const detail = String(e?.stderr || e?.message || e).trim().split("\n")[0];
      live = { state: "failed", reason: status === 124 ? "obsidian-safe eval timed out" : `eval failed: ${detail}` };
    }
  }
  if (live.state === "failed") {
    diagnostics.push({
      severity: "ERROR",
      code: "LIVE_DOM_UNAVAILABLE",
      location: "Doctor",
      message: `Live layout check did not run: ${live.reason}.`,
      fix: "Open Obsidian with the ib-deck plugin enabled and rerun, or pass --static-only to accept a static-only check explicitly.",
    });
  }
}

const errors = diagnostics.filter((d) => d.severity === "ERROR");
const warns = diagnostics.filter((d) => d.severity === "WARN");
const exitCode = errors.length > 0 ? 1 : 0;

if (jsonMode) {
  console.log(
    JSON.stringify(
      {
        file: deckPath,
        doctorBuild: BUILD_ID,
        pluginBuild,
        slides: ast.slides.length,
        theme: compiled.theme.id,
        style: stylePath,
        live,
        errors: errors.length,
        warnings: warns.length,
        diagnostics,
        slideHeights: liveSlides,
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
console.log(`=== IB Deck Doctor: ${basename(deckPath)} ===`);
console.log(`Doctor ${BUILD_ID} | Plugin ${pluginBuild ?? "n/a"} | Slides ${ast.slides.length} | Theme ${compiled.theme.id}`);
console.log(`Style rules: ${stylePath ?? "none"} | Live layout: ${liveText}`);
if (liveSlides.length) {
  console.log(`Heights (max 720px): ${liveSlides.map((s) => `${s.label}:${s.heightPx}px`).join(", ")}`);
}
if (screenshotsDir && live.state === "passed") console.log(`Screenshots: ${shotCount} PNG(s) in ${screenshotsDir}`);
console.log(`Errors: ${errors.length} | Warnings: ${warns.length}`);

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
process.exit(exitCode);
