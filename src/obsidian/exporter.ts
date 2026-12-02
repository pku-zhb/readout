import type { CompiledReadout } from "../core/compiler";
import { drawChart } from "../core/draw";
import { ECHARTS_CDN_URL, PLOTLY_CDN_URL } from "../core/build-info";
import { fitPages } from "../core/limits";
import { escapeHtml } from "../core/markdown";

/** How the exported HTML loads chart engines: sibling local assets, inlined source, or pinned CDN. */
export type PlotlyEmbed =
  | { inline: string; echarts?: string }
  | { external: { plotly?: string; echarts?: string } }
  | { cdn: true };

export interface ExportHtmlOptions {
  /** When set, emit a chromeless 1280×720 single-page document for offscreen PNG capture. */
  capturePageIndex?: number;
  /** Omit the top toolbar and outline sidebar and let the document scroll naturally (for static publishing and embeds). */
  chromeless?: boolean;
}

/**
 * Build an HTML document with pages, CSS, and chart specs. Chart engines can be referenced as
 * sibling local files (default for web publishing), inlined into a single offline file, or loaded from CDN.
 */
export function buildStandaloneHtml(
  title: string,
  compiled: CompiledReadout,
  pluginCss: string,
  plotly: PlotlyEmbed,
  opts?: ExportHtmlOptions
): string {
  const used = opts?.capturePageIndex === undefined ? compiled.charts : compiled.charts.filter(c => c.pageLabel === `P${opts.capturePageIndex + 1}`);
  function script(url: string, source?: string, externalSrc?: string) {
    if ("cdn" in plotly) return `<script src="${url}"></script>`;
    if ("external" in plotly) {
      if (!externalSrc) throw new Error("Missing external chart engine path");
      return `<script src="${escapeHtml(externalSrc)}"></script>`;
    }
    if (!source) throw new Error("Missing inline chart engine");
    return `<script>${source.replace(/<\/script/gi, "<\\/script")}</script>`;
  }
  const plotlyTag = [
    used.some(c => !c.spec.option)
      ? script(
          PLOTLY_CDN_URL,
          "inline" in plotly ? plotly.inline : undefined,
          "external" in plotly ? plotly.external.plotly : undefined,
        )
      : "",
    used.some(c => c.spec.option)
      ? script(
          ECHARTS_CDN_URL,
          "inline" in plotly ? plotly.echarts : undefined,
          "external" in plotly ? plotly.external.echarts : undefined,
        )
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  if (opts?.capturePageIndex !== undefined) {
    const idx = Math.max(0, Math.min(compiled.pagesHtml.length - 1, opts.capturePageIndex));
    const pageHtml = compiled.pagesHtml[idx] || "";
    const pageLabel = `P${idx + 1}`;
    const pageCharts = compiled.charts
      .filter((c) => c.pageLabel === pageLabel)
      .map((c) => ({ domId: c.domId, ...c.spec, data: c.spec.data, layout: c.spec.layout, config: c.spec.config }));
    const chartsJson = JSON.stringify(pageCharts).replace(/<\//g, "<\\/");
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - ${pageLabel}</title>
  ${plotlyTag}
  <style>
    html, body { margin: 0; padding: 0; width: 1280px; height: 720px; overflow: hidden; background: #FFF; }
    ${pluginCss}
    .ro-view-root { height: 720px; }
    .ro-page-shell { width: 1280px; height: 720px; box-shadow: none; border-radius: 0; }
    .ro-page { transform: none !important; }
  </style>
</head>
<body>
  <div class="ro-view-root" style="${compiled.cssVarsStyle}; --ro-scale: 1;">
    <div class="ro-page-shell is-current">${pageHtml}</div>
  </div>
  <script>
    const CHARTS = ${chartsJson};
    const fitPages = ${fitPages.toString()};
    window.addEventListener("load", async () => {
      for (const c of CHARTS) {
        const el = document.getElementById(c.domId);
        if (el) await (${drawChart.toString()})(el,c,window.Plotly,window.echarts);
      }
      fitPages(document.body);
      window.__ready = true;
    });
  </script>
</body>
</html>`;
  }

  const shells = compiled.pagesHtml
    .map((pHtml, i) => `<div class="ro-page-shell${i === 0 ? " is-current" : ""}" data-index="${i}">${pHtml}</div>`)
    .join("\n");

  const outlineItems = compiled.outline
    .map((item) => {
      const cls = [
        "ro-outline-item",
        item.isCover ? "is-cover" : "",
        item.isSection ? "is-section" : "",
        item.index === 0 ? "is-active" : "",
      ]
        .filter(Boolean)
        .join(" ");
      return `<button class="${cls}" data-index="${item.index}" title="${escapeHtml(item.title)}"><span class="ro-outline-num">${escapeHtml(item.label)}</span><span class="ro-outline-title">${escapeHtml(item.title)}</span></button>`;
    })
    .join("\n");

  const chartsJson = JSON.stringify(
    compiled.charts.map((c) => ({
      domId: c.domId,
      ...c.spec,
      data: c.spec.data,
      layout: c.spec.layout,
      config: c.spec.config,
    }))
  ).replace(/<\//g, "<\\/");

  if (opts?.chromeless) {
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  ${plotlyTag}
  <style>
    html, body { margin: 0; padding: 0; background: #EEF2F6; }
    ${pluginCss}
    html, body, .ro-view-root, .ro-body, .ro-stage { height: auto; overflow: visible; }
    @media print {
      .ro-body { display: block !important; overflow: visible !important; }
      .ro-stage { display: block !important; padding: 0 !important; overflow: visible !important; background: #FFF !important; }
      .ro-page-shell { display: block !important; margin: 0 !important; }
      .ro-page-shell:last-child { page-break-after: auto !important; break-after: auto !important; }
    }
  </style>
</head>
<body>
  <div class="ro-view-root" style="${compiled.cssVarsStyle}; --ro-scale: 0.9;">
    <div class="ro-body">
      <div class="ro-stage" id="stage">
        ${shells}
      </div>
    </div>
  </div>
  <script>
    const CHARTS = ${chartsJson};
    const fitPages = ${fitPages.toString()};
    const root = document.querySelector(".ro-view-root");
    const stage = document.getElementById("stage");

    function updateScale() {
      const w = stage.clientWidth || window.innerWidth;
      const pad = w < 600 ? 16 : 48;
      const s = Math.min(1.0, Math.max(0.25, (w - pad) / 1280));
      root.style.setProperty("--ro-scale", s.toFixed(4));
    }

    window.addEventListener("resize", updateScale);
    window.addEventListener("load", async () => {
      updateScale();
      for (const c of CHARTS) {
        const el = document.getElementById(c.domId);
        if (el) await (${drawChart.toString()})(el,c,window.Plotly,window.echarts);
      }
      fitPages(stage);
      window.__ready = true;
    });
  </script>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  ${plotlyTag}
  <style>
    html, body { margin: 0; padding: 0; height: 100%; background: #EEF2F6; }
    ${pluginCss}
    @media print {
      .ro-toolbar, .ro-outline { display: none !important; }
      .ro-body { display: block !important; overflow: visible !important; }
      .ro-stage { display: block !important; padding: 0 !important; overflow: visible !important; background: #FFF !important; }
      .ro-page-shell { display: block !important; margin: 0 !important; }
      .ro-page-shell:last-child { page-break-after: auto !important; break-after: auto !important; }
    }
  </style>
</head>
<body>
  <div class="ro-view-root" style="${compiled.cssVarsStyle}; --ro-scale: 0.9;">
    <div class="ro-toolbar">
      <div class="ro-toolbar-group">
        <button class="ro-btn" id="btn-outline">目录</button>
        <span class="ro-toolbar-title">${escapeHtml(title)}</span>
      </div>
      <div class="ro-toolbar-group">
        <button class="ro-btn is-active" id="btn-scroll">连读视图</button>
        <button class="ro-btn" id="btn-present">单页翻阅 (←/→)</button>
        <button class="ro-btn" onclick="window.print()">打印 / 导出 PDF</button>
      </div>
    </div>
    <div class="ro-body">
      <aside class="ro-outline" id="outline">
        <div class="ro-outline-hd">结论目录 (${compiled.outline.length})</div>
        <div class="ro-outline-list">${outlineItems}</div>
      </aside>
      <div class="ro-stage" id="stage">
        ${shells}
      </div>
    </div>
  </div>
  <script>
    const CHARTS = ${chartsJson};
    const fitPages = ${fitPages.toString()};
    const root = document.querySelector(".ro-view-root");
    const outline = document.getElementById("outline");
    const stage = document.getElementById("stage");
    let shells = [...document.querySelectorAll(".ro-page-shell")];
    const navItems = [...document.querySelectorAll(".ro-outline-item")];
    let present = false;
    let cur = 0;

    function updateScale() {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const s = present
        ? Math.min((w - 32) / 1280, (h - 24) / 720)
        : Math.min(1.0, Math.max(0.4, (w - 48) / 1280));
      root.style.setProperty("--ro-scale", s.toFixed(4));
    }

    function setActiveNav(idx) {
      navItems.forEach((el, i) => el.classList.toggle("is-active", i === idx));
    }

    function setPage(idx) {
      cur = Math.max(0, Math.min(shells.length - 1, idx));
      shells.forEach((el, i) => el.classList.toggle("is-current", i === cur));
      setActiveNav(cur);
    }

    navItems.forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute("data-index") || 0);
        setPage(idx);
        if (!present && shells[idx]) shells[idx].scrollIntoView({ behavior: "smooth", block: "start" });
      };
    });

    document.getElementById("btn-outline").onclick = () => {
      const open = outline.classList.toggle("is-open");
      document.getElementById("btn-outline").classList.toggle("is-active", open);
      updateScale();
    };

    document.getElementById("btn-scroll").onclick = () => {
      present = false;
      stage.classList.remove("is-present");
      document.getElementById("btn-scroll").classList.add("is-active");
      document.getElementById("btn-present").classList.remove("is-active");
      updateScale();
    };
    document.getElementById("btn-present").onclick = () => {
      present = true;
      stage.classList.add("is-present");
      document.getElementById("btn-present").classList.add("is-active");
      document.getElementById("btn-scroll").classList.remove("is-active");
      setPage(cur);
      updateScale();
    };
    window.addEventListener("keydown", (e) => {
      if (!present) return;
      if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); setPage(cur + 1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); setPage(cur - 1); }
      if (e.key === "Escape") document.getElementById("btn-scroll").click();
    });
    window.addEventListener("resize", updateScale);
    window.addEventListener("load", async () => {
      updateScale();
      for (const c of CHARTS) {
        const el = document.getElementById(c.domId);
        if (el) await (${drawChart.toString()})(el,c,window.Plotly,window.echarts);
      }
      fitPages(stage);
      shells = [...document.querySelectorAll(".ro-page-shell")];
      window.__ready = true;
    });
  </script>
</body>
</html>`;
}
