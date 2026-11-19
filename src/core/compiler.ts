import { escapeHtml, renderInline, renderMarkdown } from "./markdown";
import { ensureBuiltinsRegistered, validateDeck } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import { GS_LIGHT_THEME, themeToCssVars } from "./themes";
import type { CompiledPlotlySpec, DeckAST, Diagnostic, RenderContext, SlideAST, ThemeSpec } from "./types";

export interface ChartMount {
  domId: string;
  slideLabel: string;
  slotIndex: number;
  spec: CompiledPlotlySpec;
}

export interface CompiledDeck {
  theme: ThemeSpec;
  cssVarsStyle: string;
  slidesHtml: string[];
  charts: ChartMount[];
  diagnostics: Diagnostic[];
}

export function compileDeck(deck: DeckAST, themeOverride?: string): CompiledDeck {
  ensureBuiltinsRegistered();
  const diagnostics = validateDeck(deck);
  const themeId = themeOverride || deck.themeId;
  const theme = ThemeRegistry.get(themeId) || GS_LIGHT_THEME;
  const vars = themeToCssVars(theme);
  const cssVarsStyle = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");

  const charts: ChartMount[] = [];
  const totalSlides = deck.slides.length;
  const slidesHtml = deck.slides.map((sl) => compileSlide(sl, totalSlides, theme, charts));

  return {
    theme,
    cssVarsStyle,
    slidesHtml,
    charts,
    diagnostics,
  };
}

function compileSlide(
  slide: SlideAST,
  totalSlides: number,
  theme: ThemeSpec,
  charts: ChartMount[]
): string {
  const layout = LayoutRegistry.get(slide.layoutId) || LayoutRegistry.get("single")!;
  const hasTakeaway = Boolean(slide.takeaway);

  const slotHtmls = slide.slots.slice(0, layout.slots).map((slotItems, sIdx) => {
    const slotDim = layout.slotDims[sIdx] || layout.slotDims[0];
    const ctx: RenderContext = {
      theme,
      slotDim,
      hasTakeaway,
      slideIndex: slide.index,
      slotIndex: sIdx,
    };

    const innerParts = slotItems.map((item, itemIdx) => {
      if (item.kind === "markdown") {
        return `<div class="ibd-md">${renderMarkdown(item.raw)}</div>`;
      }
      if (item.kind === "block") {
        if (item.parseError) {
          return `<div class="ibd-err">YAML Error in block:${escapeHtml(item.blockType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const bSpec = BlockRegistry.get(item.blockType);
        if (!bSpec) {
          return `<div class="ibd-err">Unknown block:${escapeHtml(item.blockType)}</div>`;
        }
        return bSpec.renderHtml(item.parsed, ctx);
      }
      if (item.kind === "chart") {
        if (item.parseError) {
          return `<div class="ibd-err">YAML Error in chart:${escapeHtml(item.chartType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const cSpec = ChartRegistry.get(item.chartType);
        if (!cSpec) {
          return `<div class="ibd-err">Unknown chart:${escapeHtml(item.chartType)}</div>`;
        }
        const compiled = cSpec.compile(item.parsed, ctx);
        const domId = `ibd-plot-${slide.index}-${sIdx}-${itemIdx}`;
        charts.push({
          domId,
          slideLabel: slide.label,
          slotIndex: sIdx + 1,
          spec: compiled,
        });
        const plotDiv = `<div id="${domId}" class="ibd-plot" style="width:100%;height:${compiled.heightPx}px;"></div>`;
        if (compiled.title || compiled.unit) {
          return `<div class="ibd-exhibit">
            <div class="ibd-exhibit-hd">
              <span class="ibd-exhibit-title">${renderInline(compiled.title || "")}</span>
              <span class="ibd-exhibit-unit">${renderInline(compiled.unit || "")}</span>
            </div>
            ${plotDiv}
          </div>`;
        }
        return plotDiv;
      }
      return "";
    });

    return `<div class="ibd-slot ibd-slot-${sIdx + 1}">${innerParts.join("\n")}</div>`;
  });

  if (layout.chromeless) {
    return `<section class="ibd-slide is-chromeless" data-slide="${slide.label}" data-index="${slide.index}">
      <div class="ibd-workspace ${layout.cssClass}">${slotHtmls.join("\n")}</div>
      <span class="ibd-pagenum is-on-cover">${slide.index + 1} / ${totalSlides}</span>
    </section>`;
  }

  const trackerHtml =
    slide.trackerLeft || slide.trackerRight
      ? `<div class="ibd-tracker">
          <span class="ibd-tracker-l">${renderInline(slide.trackerLeft || "")}</span>
          <span class="ibd-tracker-r">${renderInline(slide.trackerRight || "")}</span>
        </div>`
      : "";

  const titleHtml = slide.title ? `<h2 class="ibd-action-title">${renderInline(slide.title)}</h2>` : "";
  const subHtml = slide.subtitle ? `<div class="ibd-subtitle">${renderInline(slide.subtitle)}</div>` : "";

  const takeawayHtml = slide.takeaway
    ? `<div class="ibd-sowhat${slide.takeaway.tone !== "neutral" ? ` is-${slide.takeaway.tone}` : ""}">
        <span class="ibd-sowhat-tag">${escapeHtml(slide.takeaway.tag)}</span>
        <span class="ibd-sowhat-txt">${renderInline(slide.takeaway.text)}</span>
      </div>`
    : "";

  const footerHtml = `<footer class="ibd-footer">
    <span class="ibd-footer-src">${slide.sourceLeft ? `资料来源：${renderInline(slide.sourceLeft)}` : ""}</span>
    <span class="ibd-footer-right">
      ${slide.sourceRight ? `<span class="ibd-footer-note">${renderInline(slide.sourceRight)}</span>` : ""}
      <span class="ibd-pagenum">${slide.index + 1} / ${totalSlides}</span>
    </span>
  </footer>`;

  return `<section class="ibd-slide" data-slide="${slide.label}" data-index="${slide.index}">
    <header class="ibd-header">
      ${trackerHtml}
      ${titleHtml}
      ${subHtml}
    </header>
    <div class="ibd-workspace ${layout.cssClass}">
      ${slotHtmls.join("\n")}
    </div>
    ${takeawayHtml}
    ${footerHtml}
  </section>`;
}
