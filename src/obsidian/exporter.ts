import type { CompiledReadout } from "../core/compiler";
import { PLOTLY_CDN_URL } from "../core/build-info";
import { escapeHtml } from "../core/markdown";

/** How the exported HTML gets Plotly: inlined bundled source (offline) or the pinned CDN URL. */
export type PlotlyEmbed = { inline: string } | { cdn: true };

/**
 * Build a single HTML file with pages, CSS, and chart specs inlined. Plotly is either inlined
 * (renders offline, ~4.6 MB) or loaded from the CDN at the same pinned version (needs network).
 */
export function buildStandaloneHtml(
  title: string,
  compiled: CompiledReadout,
  pluginCss: string,
  plotly: PlotlyEmbed
): string {
  const plotlyTag =
    "inline" in plotly
      ? `<script>${plotly.inline.replace(/<\/script/gi, "<\\/script")}</script>`
      : `<script src="${PLOTLY_CDN_URL}"></script>`;
  const shells = compiled.pagesHtml
    .map((pHtml, i) => `<div class="ro-page-shell${i === 0 ? " is-current" : ""}">${pHtml}</div>`)
    .join("\n");

  const chartsJson = JSON.stringify(
    compiled.charts.map((c) => ({
      domId: c.domId,
      data: c.spec.data,
      layout: c.spec.layout,
      config: c.spec.config,
    }))
  ).replace(/<\//g, "<\\/");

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
      .ro-toolbar { display: none !important; }
      .ro-stage { display: block !important; padding: 0 !important; overflow: visible !important; background: #FFF !important; }
      .ro-page-shell { display: block !important; margin: 0 !important; }
    }
  </style>
</head>
<body>
  <div class="ro-view-root" style="${compiled.cssVarsStyle}; --ro-scale: 0.9;">
    <div class="ro-toolbar">
      <div class="ro-toolbar-group">
        <span class="ro-toolbar-title">${escapeHtml(title)}</span>
      </div>
      <div class="ro-toolbar-group">
        <button class="ro-btn is-active" id="btn-scroll">连读视图</button>
        <button class="ro-btn" id="btn-present">单页翻阅 (←/→)</button>
        <button class="ro-btn" onclick="window.print()">打印 / 导出 PDF</button>
      </div>
    </div>
    <div class="ro-stage" id="stage">
      ${shells}
    </div>
  </div>
  <script>
    const CHARTS = ${chartsJson};
    const root = document.querySelector(".ro-view-root");
    const stage = document.getElementById("stage");
    const shells = [...document.querySelectorAll(".ro-page-shell")];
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

    function setPage(idx) {
      cur = Math.max(0, Math.min(shells.length - 1, idx));
      shells.forEach((el, i) => el.classList.toggle("is-current", i === cur));
    }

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
    window.addEventListener("load", () => {
      updateScale();
      for (const c of CHARTS) {
        const el = document.getElementById(c.domId);
        if (el && window.Plotly) Plotly.newPlot(el, c.data, c.layout, c.config);
      }
    });
  </script>
</body>
</html>`;
}
