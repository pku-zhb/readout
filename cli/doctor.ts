#!/usr/bin/env bun
/**
 * Readout Doctor — objective render validator for Readout Markdown notes.
 *
 *   1. Syntax (strict DSL contract): frontmatter, directives, layouts, block/chart schemas.
 *   2. Live layout: renders the Readout in a headless Chromium/Chrome browser (with local
 *      ECharts/Plotly bundles), runs the shared auto-fit / auto-continuation pass, and checks
 *      remaining overflow, chart label/legend/line collisions, missing images, and minimum legibility.
 *
 * The Doctor checks render problems only; it enforces no writing style or content rules.
 * A live check that cannot run is an ERROR unless `--static-only` is passed explicitly.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
  --static-only        Skip the live browser layout check (reported as SKIPPED, not an error)
  --screenshots <dir>  Also export 1280x720 PNGs of every rendered page to <dir>
  --vault <name>       Optional vault root hint (kept for compatibility)
  --json               Machine-readable output
  --inline             Inline chart engines directly into the single HTML file instead of sibling assets/
  --cdn                Load chart engines from pinned jsDelivr CDN instead of copying to sibling assets/
  --export-html <file> Export standalone HTML headlessly (chromeless + sibling assets/echarts.min.js by default) and exit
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
  }
  process.exit(0);
}

const compiled = compileReadout(ast);
diagnostics.push(...compiled.diagnostics);

function resolveEnginePath(name: string, vRoot: string | null): string | null {
  const envAssets = process.env.READOUT_ASSETS_DIR;
  const candidates = [
    envAssets && join(envAssets, name),
    resolve(import.meta.dir, "../assets", name),
    resolve(import.meta.dir, "..", name),
    resolve(import.meta.dir, name),
    vRoot && join(vRoot, ".obsidian/plugins/readout", name),
  ];
  return candidates.find((p): p is string => !!p && existsSync(p)) ?? null;
}

function findLocalImage(rawSrc: string, mdPath: string, vRoot: string | null): string | null {
  const cleaned = rawSrc.replace(/^\.\//, "");
  const candidates = [
    resolve(dirname(mdPath), cleaned),
    ...(vRoot ? [join(vRoot, cleaned), join(vRoot, "assets", basename(cleaned))] : []),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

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
  const cache = new Map<string, string>();
  const pagesHtml = comp.pagesHtml.map((html) => {
    let out = html;
    for (const m of html.matchAll(/<img\b[^>]*data-ro-src="([^"]+)"[^>]*>/g)) {
      const rawSrc = m[1];
      if (/^(?:https?:\/\/|data:)/i.test(rawSrc)) continue;
      let dataUrl = cache.get(rawSrc);
      if (dataUrl === undefined) {
        const found = findLocalImage(rawSrc, mdPath, vRoot);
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
      const updated = /\ssrc="/.test(m[0])
        ? m[0].replace(/\ssrc="[^"]*"/, ` src="${dataUrl}"`)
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
  function resolveRequiredEngine(name: string): string {
    const file = resolveEnginePath(name, vaultRoot);
    if (!file) throw new Error("Offline export needs the bundled Readout engine " + name);
    return file;
  }
  const needsPlotly = withImgs.charts.some((c) => !c.spec.option);
  const needsECharts = withImgs.charts.some((c) => c.spec.option);
  const useInline = args.includes("--inline");
  const useCdn = args.includes("--cdn") && !useInline;
  mkdirSync(dirname(exportHtmlPath), { recursive: true });
  let embed: Parameters<typeof buildStandaloneHtml>[3];
  if (useCdn) {
    embed = { cdn: true as const };
  } else if (useInline) {
    embed = {
      inline: needsPlotly ? readFileSync(resolveRequiredEngine("plotly.min.js"), "utf8") : "",
      echarts: needsECharts ? readFileSync(resolveRequiredEngine("echarts.min.js"), "utf8") : "",
    };
  } else {
    const assetsDir = join(dirname(exportHtmlPath), "assets");
    if (needsPlotly || needsECharts) mkdirSync(assetsDir, { recursive: true });
    let plotlyRel: string | undefined;
    let echartsRel: string | undefined;
    if (needsPlotly) {
      copyFileSync(resolveRequiredEngine("plotly.min.js"), join(assetsDir, "plotly.min.js"));
      plotlyRel = "assets/plotly.min.js";
    }
    if (needsECharts) {
      copyFileSync(resolveRequiredEngine("echarts.min.js"), join(assetsDir, "echarts.min.js"));
      echartsRel = "assets/echarts.min.js";
    }
    embed = { external: { plotly: plotlyRel, echarts: echartsRel } };
  }
  const html = buildStandaloneHtml(title, withImgs, stylesCss, embed, { chromeless: !withToolbar });
  writeFileSync(exportHtmlPath, html, "utf8");
  console.log(`Exported Readout HTML (${withToolbar ? "with toolbar" : "chromeless"}, ${withImgs.pagesHtml.length} pages): ${exportHtmlPath}`);
  process.exit(0);
}

type LiveStatus = { state: "passed" | "skipped" | "failed"; reason?: string };
let live: LiveStatus = { state: "skipped", reason: "--static-only" };
let livePages: PageMeasure[] = [];
let pluginBuild: string | null = null;
let shotCount = 0;

function findChromeBinary(): string | null {
  const envCandidates = [process.env.READOUT_CHROME, process.env.CHROME_PATH].filter((p): p is string => !!p);
  const fixedCandidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ];
  for (const c of [...envCandidates, ...fixedCandidates]) {
    if (existsSync(c)) return c;
  }
  for (const name of ["google-chrome", "chromium", "chromium-browser"]) {
    const found = Bun.which(name);
    if (found) return found;
  }
  return null;
}

function resolvePagesForBrowser(): { pagesHtml: string[]; missingImages: Array<{ pageLabel: string; src: string }> } {
  const missingImages: Array<{ pageLabel: string; src: string }> = [];
  const pagesHtml = compiled.pagesHtml.map((html) => {
    const pageMatch = html.match(/<section\b[^>]*data-page="([^"]+)"/);
    const pageLabel = pageMatch?.[1] || "Page";
    let out = html;
    for (const m of html.matchAll(/<img\b[^>]*data-ro-src="([^"]+)"[^>]*>/g)) {
      const rawSrc = m[1].trim();
      if (!rawSrc || /^(?:https?:\/\/|data:)/i.test(rawSrc)) continue;
      const found = findLocalImage(rawSrc, readoutPath, vaultRoot);
      if (!found) {
        missingImages.push({ pageLabel, src: rawSrc });
      } else {
        const fileUrl = pathToFileURL(found).href;
        const updated = /\ssrc="/.test(m[0])
          ? m[0].replace(/\ssrc="[^"]*"/, ` src="${fileUrl}"`)
          : m[0].replace(/<img\b/, `<img src="${fileUrl}"`);
        out = out.replace(m[0], updated);
      }
    }
    return out;
  });
  return { pagesHtml, missingImages };
}

function buildProbeHtml(pagesHtml: string[], plotlyFile: string | null, echartsFile: string | null): string {
  const charts = compiled.charts.map((c) => ({
    domId: c.domId,
    pageLabel: c.pageLabel,
    slotIndex: c.slotIndex,
    ...c.spec,
    data: c.spec.data,
    layout: c.spec.layout,
    config: c.spec.config,
  }));
  const scriptTags = [
    echartsFile ? `<script src="${pathToFileURL(echartsFile).href}"></script>` : "",
    plotlyFile ? `<script src="${pathToFileURL(plotlyFile).href}"></script>` : "",
  ].filter(Boolean).join("\n");
  const safeChartsJson = JSON.stringify(charts).replace(/<\//g, "<\\/");
  const safeCss = stylesCss.replace(/<\/style/gi, "<\\/style");
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
${scriptTags}
<style>
html, body { margin: 0; padding: 0; background: #ffffff; }
${safeCss}
.ro-doctor-probe .ro-page-shell { width: 1280px; height: auto; box-shadow: none; border-radius: 0; }
body.ro-shot-mode { width: 1280px; height: 720px; overflow: hidden; }
body.ro-shot-mode .ro-page-shell { display: none; width: 1280px; height: 720px; }
body.ro-shot-mode .ro-page-shell.is-current { display: block; }
body.ro-shot-mode .ro-page { transform: none !important; }
</style>
</head>
<body>
<div class="ro-view-root ro-doctor-probe" style="${compiled.cssVarsStyle}; --ro-scale: 1;">
${pagesHtml.map((h) => `<div class="ro-page-shell">${h}</div>`).join("\n")}
</div>
<script>
const C = ${safeChartsJson};
const fitPages = ${fitPages.toString()};
const measurePages = ${measurePages.toString()};
const draw = ${drawChart.toString()};

window.__showPage = function (idx) {
  document.body.classList.add("ro-shot-mode");
  document.querySelectorAll(".ro-page-shell").forEach(function (el, k) {
    el.classList.toggle("is-current", k === idx);
  });
  window.dispatchEvent(new Event("resize"));
};

window.onload = async function () {
  try {
    const root = document.querySelector(".ro-doctor-probe");
    const overlaps = function (A, B, min) {
      const xo = Math.min(A.right, B.right) - Math.max(A.left, B.left);
      const yo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
      return xo > min && yo > min ? { xo: Math.round(xo), yo: Math.round(yo) } : null;
    };
    const box = function (el) {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent || "").trim(), left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height };
    };

    const chartResults = [];
    const fontIssues = [];
    for (const ch of C) {
      const el = root.querySelector("#" + ch.domId);
      if (!el) continue;
      let err = null;
      try {
        await draw(el, ch, window.Plotly, window.echarts);
        if (ch.option && !el.querySelector("svg path,svg rect,svg text")) {
          throw new Error("ECharts SVG is empty");
        }
      } catch (e) {
        err = String((e && e.message) || e);
      }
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
    const pages = measurePages(root);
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
    window.__doctorResult = { ok: true, pages: pages, chartResults: chartResults, fontIssues: fontIssues, totalPages: document.querySelectorAll(".ro-page-shell").length };
  } catch (e) {
    window.__doctorResult = { ok: false, reason: String((e && e.message) || e) };
  }
  window.__doctorReady = true;
};
</script>
</body>
</html>`;
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.id && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id)!;
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else p.resolve(msg.result);
        }
      } catch {
        // ignore malformed CDP event
      }
    };
    ws.onclose = () => {
      for (const [, p] of this.pending) p.reject(new Error("CDP WebSocket closed"));
      this.pending.clear();
    };
  }

  static connect(wsUrl: string): Promise<CdpClient> {
    return new Promise((resolveConnect, rejectConnect) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch {}
        rejectConnect(new Error("CDP WebSocket connection timed out"));
      }, 10000);
      ws.onopen = () => {
        clearTimeout(timer);
        resolveConnect(new CdpClient(ws));
      };
      ws.onerror = () => {
        clearTimeout(timer);
        rejectConnect(new Error("CDP WebSocket connection failed"));
      };
    });
  }

  send(method: string, params: Record<string, any> = {}, timeoutMs = 30000): Promise<any> {
    const id = this.nextId++;
    return new Promise((res, rej) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rej(new Error(`CDP ${method} timed out`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); res(v); },
        reject: (e) => { clearTimeout(timer); rej(e); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close(): void {
    try { this.ws.close(); } catch {}
  }
}

async function waitForDevToolsPort(stderr: ReadableStream<Uint8Array>, timeoutMs: number): Promise<number> {
  const reader = stderr.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  const deadline = Date.now() + timeoutMs;
  try {
    while (Date.now() < deadline) {
      const remaining = Math.max(100, deadline - Date.now());
      const chunk = await Promise.race([
        reader.read(),
        new Promise<{ done: true; value: undefined }>((r) => setTimeout(() => r({ done: true, value: undefined }), remaining)),
      ]);
      if (chunk.value) {
        buf += decoder.decode(chunk.value, { stream: true });
        const m = buf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
        if (m) return Number(m[1]);
      }
      if (chunk.done) break;
    }
  } finally {
    try { reader.releaseLock(); } catch {}
  }
  throw new Error(`Headless browser did not expose DevTools port (${buf.trim().slice(0, 160)})`);
}

async function runHeadlessLiveCheck(): Promise<{
  ok: boolean;
  reason?: string;
  pages?: PageMeasure[];
  chartResults?: any[];
  missingImages?: Array<{ pageLabel: string; src: string }>;
  fontIssues?: any[];
  shotError?: string | null;
  shotCount?: number;
}> {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    return { ok: false, reason: "No Chrome/Chromium binary found (set READOUT_CHROME if installed in a custom path)" };
  }
  const needsPlotly = compiled.charts.some((c) => !c.spec.option);
  const needsECharts = compiled.charts.some((c) => !!c.spec.option);
  const plotlyFile = needsPlotly ? resolveEnginePath("plotly.min.js", vaultRoot) : null;
  const echartsFile = needsECharts ? resolveEnginePath("echarts.min.js", vaultRoot) : null;
  if (needsPlotly && !plotlyFile) return { ok: false, reason: "Bundled plotly.min.js not found" };
  if (needsECharts && !echartsFile) return { ok: false, reason: "Bundled echarts.min.js not found" };

  const { pagesHtml, missingImages } = resolvePagesForBrowser();
  const workDir = mkdtempSync(join(tmpdir(), "readout-doctor-"));
  const profileDir = join(workDir, "chrome-profile");
  const probeHtmlPath = join(workDir, "probe.html");
  writeFileSync(probeHtmlPath, buildProbeHtml(pagesHtml, plotlyFile, echartsFile), "utf8");

  const proc = Bun.spawn(
    [
      chromeBin,
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--window-size=1280,720",
      "--allow-file-access-from-files",
      `--user-data-dir=${profileDir}`,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe" }
  );

  let cdp: CdpClient | null = null;
  try {
    const port = await waitForDevToolsPort(proc.stderr as ReadableStream<Uint8Array>, 15000);
    let pageWsUrl: string | null = null;
    for (let i = 0; i < 30; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (res.ok) {
          const targets = (await res.json()) as any[];
          const pageTarget = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
          if (pageTarget) {
            pageWsUrl = pageTarget.webSocketDebuggerUrl;
            break;
          }
        }
      } catch {
        // retry
      }
      await Bun.sleep(100);
    }
    if (!pageWsUrl) return { ok: false, reason: "Headless browser page target did not appear" };

    cdp = await CdpClient.connect(pageWsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 720,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await cdp.send("Page.navigate", { url: pathToFileURL(probeHtmlPath).href });

    const timeoutMs = screenshotsDir ? 120000 : 45000;
    const deadline = Date.now() + timeoutMs;
    let report: any = null;
    while (Date.now() < deadline) {
      const ev = await cdp.send("Runtime.evaluate", {
        expression: "window.__doctorReady ? JSON.stringify(window.__doctorResult) : null",
        returnByValue: true,
      });
      const val = ev?.result?.value;
      if (typeof val === "string") {
        report = JSON.parse(val);
        break;
      }
      await Bun.sleep(100);
    }
    if (!report) return { ok: false, reason: "Headless browser layout check timed out" };
    if (!report.ok) return { ok: false, reason: report.reason || "Headless browser probe failed" };

    let shotError: string | null = null;
    let captured = 0;
    if (screenshotsDir) {
      try {
        mkdirSync(screenshotsDir, { recursive: true });
        const total = Number(report.totalPages || 0);
        for (let i = 0; i < total; i++) {
          await cdp.send("Runtime.evaluate", { expression: `window.__showPage(${i})`, returnByValue: true });
          await Bun.sleep(180);
          const shot = await cdp.send("Page.captureScreenshot", {
            format: "png",
            clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 },
          });
          writeFileSync(join(screenshotsDir, `P${String(i + 1).padStart(2, "0")}.png`), Buffer.from(shot.data, "base64"));
          captured++;
        }
      } catch (e: any) {
        shotError = String(e?.message || e);
      }
    }

    return {
      ok: true,
      pages: report.pages || [],
      chartResults: report.chartResults || [],
      missingImages,
      fontIssues: report.fontIssues || [],
      shotError,
      shotCount: captured,
    };
  } catch (e: any) {
    return { ok: false, reason: String(e?.message || e) };
  } finally {
    if (cdp) cdp.close();
    try { proc.kill(); } catch {}
    try { await proc.exited; } catch {}
    try { rmSync(workDir, { recursive: true, force: true }); } catch {}
  }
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
  const report = await runHeadlessLiveCheck();
  if (!report.ok) {
    live = { state: "failed", reason: report.reason };
  } else {
    live = { state: "passed" };
    livePages = report.pages || [];
    shotCount = report.shotCount || 0;
    diagnostics.push(...overflowDiagnostics(livePages));
    for (const c of report.chartResults || []) diagnostics.push(...chartDiagnostics(c));
    for (const mi of report.missingImages || []) {
      diagnostics.push({
        severity: "ERROR",
        code: "MISSING_IMAGE",
        location: mi.pageLabel || "Page",
        message: `Image "${mi.src}" was not found.`,
        fix: "Check the image path or attachment filename in `block:image`.",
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
        fix: "Rerun without --screenshots, or verify the headless Chrome binary.",
      });
    }
  }
  if (live.state === "failed") {
    diagnostics.push({
      severity: "ERROR",
      code: "LIVE_DOM_UNAVAILABLE",
      location: "Doctor",
      message: `Live layout check did not run: ${live.reason}.`,
      fix: "Ensure Chrome/Chromium is available (or set READOUT_CHROME), or pass --static-only to accept a static-only check explicitly.",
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
  console.log(
    `Heights (max 720px): ${livePages
      .map((p) => {
        if (p.overflowTableRows && p.overflowTableRows > 0) {
          return `${p.label}:OVER+${p.overflowPx || 0}px(${p.overflowTableRows} rows)`;
        }
        if (p.overflowPx && p.overflowPx > 0) {
          return `${p.label}:OVER+${p.overflowPx}px`;
        }
        if (!p.chromeless && typeof p.freePx === "number" && p.freePx > 0) {
          return `${p.label}:${p.heightPx}px(free ${p.freePx}px/~${p.freeTableRows || 0}r)`;
        }
        return `${p.label}:${p.heightPx}px`;
      })
      .join(", ")}`
  );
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
