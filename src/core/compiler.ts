import { escapeHtml, renderInline, renderMarkdown } from "./markdown";
import { ensureBuiltinsRegistered, validateReadout } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import { GS_LIGHT_THEME, themeToCssVars } from "./themes";
import type { CompiledPlotlySpec, Diagnostic, PageAST, ReadoutAST, RenderContext, ThemeSpec } from "./types";

export interface ChartMount {
  domId: string;
  pageLabel: string;
  slotIndex: number;
  spec: CompiledPlotlySpec;
}

export interface CompiledReadout {
  theme: ThemeSpec;
  cssVarsStyle: string;
  pagesHtml: string[];
  charts: ChartMount[];
  diagnostics: Diagnostic[];
}

export function compileReadout(readout: ReadoutAST, themeOverride?: string): CompiledReadout {
  ensureBuiltinsRegistered();
  const diagnostics = validateReadout(readout);
  const themeId = themeOverride || readout.themeId;
  const theme = ThemeRegistry.get(themeId) || GS_LIGHT_THEME;
  const vars = themeToCssVars(theme);
  const cssVarsStyle = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");

  const charts: ChartMount[] = [];
  const totalPages = readout.pages.length;
  const pagesHtml = readout.pages.map((pg) => compilePage(pg, totalPages, theme, charts));

  return {
    theme,
    cssVarsStyle,
    pagesHtml,
    charts,
    diagnostics,
  };
}

function compilePage(
  page: PageAST,
  totalPages: number,
  theme: ThemeSpec,
  charts: ChartMount[]
): string {
  const layout = LayoutRegistry.get(page.layoutId) || LayoutRegistry.get("single")!;
  const hasTakeaway = Boolean(page.takeaway);

  const slotHtmls = page.slots.slice(0, layout.slots).map((slotItems, sIdx) => {
    const slotDim = layout.slotDims[sIdx] || layout.slotDims[0];
    const ctx: RenderContext = {
      theme,
      slotDim,
      hasTakeaway,
      pageIndex: page.index,
      slotIndex: sIdx,
    };

    const innerParts = slotItems.map((item, itemIdx) => {
      if (item.kind === "markdown") {
        return `<div class="ro-md">${renderMarkdown(item.raw)}</div>`;
      }
      if (item.kind === "block") {
        if (item.parseError) {
          return `<div class="ro-err">YAML Error in block:${escapeHtml(item.blockType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const bSpec = BlockRegistry.get(item.blockType);
        if (!bSpec) {
          return `<div class="ro-err">Unknown block:${escapeHtml(item.blockType)}</div>`;
        }
        return bSpec.renderHtml(item.parsed, ctx);
      }
      if (item.kind === "chart") {
        if (item.parseError) {
          return `<div class="ro-err">YAML Error in chart:${escapeHtml(item.chartType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const cSpec = ChartRegistry.get(item.chartType);
        if (!cSpec) {
          return `<div class="ro-err">Unknown chart:${escapeHtml(item.chartType)}</div>`;
        }
        const compiled = cSpec.compile(item.parsed, ctx);
        const domId = `ro-plot-${page.index}-${sIdx}-${itemIdx}`;
        charts.push({
          domId,
          pageLabel: page.label,
          slotIndex: sIdx + 1,
          spec: compiled,
        });
        const plotDiv = `<div id="${domId}" class="ro-plot" style="width:100%;height:${compiled.heightPx}px;"></div>`;
        if (compiled.title || compiled.unit) {
          return `<div class="ro-exhibit">
            <div class="ro-exhibit-hd">
              <span class="ro-exhibit-title">${renderInline(compiled.title || "")}</span>
              <span class="ro-exhibit-unit">${renderInline(compiled.unit || "")}</span>
            </div>
            ${plotDiv}
          </div>`;
        }
        return plotDiv;
      }
      return "";
    });

    return `<div class="ro-slot ro-slot-${sIdx + 1}">${innerParts.join("\n")}</div>`;
  });

  if (layout.chromeless) {
    return `<section class="ro-page is-chromeless" data-page="${page.label}" data-index="${page.index}">
      <div class="ro-workspace ${layout.cssClass}">${slotHtmls.join("\n")}</div>
      <span class="ro-pagenum is-on-cover">${page.index + 1} / ${totalPages}</span>
    </section>`;
  }

  const trackerHtml =
    page.trackerLeft || page.trackerRight
      ? `<div class="ro-tracker">
          <span class="ro-tracker-l">${renderInline(page.trackerLeft || "")}</span>
          <span class="ro-tracker-r">${renderInline(page.trackerRight || "")}</span>
        </div>`
      : "";

  const titleHtml = page.title ? `<h2 class="ro-action-title">${renderInline(page.title)}</h2>` : "";
  const subHtml = page.subtitle ? `<div class="ro-subtitle">${renderInline(page.subtitle)}</div>` : "";

  const takeawayHtml = page.takeaway
    ? `<div class="ro-sowhat${page.takeaway.tone !== "neutral" ? ` is-${page.takeaway.tone}` : ""}">
        <span class="ro-sowhat-tag">${escapeHtml(page.takeaway.tag)}</span>
        <span class="ro-sowhat-txt">${renderInline(page.takeaway.text)}</span>
      </div>`
    : "";

  const footerHtml = `<footer class="ro-footer">
    <span class="ro-footer-src">${page.sourceLeft ? `资料来源：${renderInline(page.sourceLeft)}` : ""}</span>
    <span class="ro-footer-right">
      ${page.sourceRight ? `<span class="ro-footer-note">${renderInline(page.sourceRight)}</span>` : ""}
      <span class="ro-pagenum">${page.index + 1} / ${totalPages}</span>
    </span>
  </footer>`;

  return `<section class="ro-page" data-page="${page.label}" data-index="${page.index}">
    <header class="ro-header">
      ${trackerHtml}
      ${titleHtml}
      ${subHtml}
    </header>
    <div class="ro-workspace ${layout.cssClass}">
      ${slotHtmls.join("\n")}
    </div>
    ${takeawayHtml}
    ${footerHtml}
  </section>`;
}
