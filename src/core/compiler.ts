import { chartDefaults, semanticOption } from "./echarts";
import { escapeHtml, renderInline, renderMarkdown } from "./markdown";
import { ensureBuiltinsRegistered, validateReadout } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import { LIGHT_THEME, themeToCssVars } from "./themes";
import type { CompiledPlotlySpec, Diagnostic, PageAST, ReadoutAST, RenderContext, SlotItem, ThemeSpec } from "./types";

function sanitizeId(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
}

function shortHash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}-${n++}`;
  }
  used.add(id);
  return id;
}

function pageAnchorSeed(page: PageAST): string {
  if (page.title && page.title.trim()) return `title:${page.title.trim()}`;
  const special = page.slots.flat().find((it) => it.kind === "block" && (it.blockType === "cover" || it.blockType === "section"));
  if (special && special.kind === "block" && special.parsed?.title) {
    return `${special.blockType}:${special.parsed.number || ""}:${String(special.parsed.title).trim()}`;
  }
  if (page.trackerLeft && page.trackerLeft.trim()) return `tracker:${page.trackerLeft.trim()}`;
  for (const it of page.slots.flat()) {
    if (it.kind === "chart" && it.parsed?.title) return `chart:${String(it.parsed.title).trim()}`;
    if (it.kind === "block" && it.parsed?.title) return `block:${String(it.parsed.title).trim()}`;
    if (it.kind === "markdown" && it.raw.trim()) return `md:${it.raw.trim().slice(0, 80)}`;
  }
  return `layout:${page.layoutId}`;
}

function attachRootId(html: string, id: string): string {
  const m = html.match(/^(\s*<[a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?(\/?>)/);
  if (!m) return html;
  const attrs = m[2] || "";
  if (/id\s*=/.test(attrs)) return html;
  return `${m[1]} id="${id}"${attrs}${m[3]}${html.slice(m[0].length)}`;
}

function isVisualSlotItem(it: SlotItem): boolean {
  return it.kind === "chart" || (it.kind === "block" && it.blockType === "image");
}

/** Conservative height estimate (px) for non-visual siblings sharing a slot with a chart or image. */
function estimateSiblingHeight(it: SlotItem): number {
  if (isVisualSlotItem(it)) return 0;
  if (it.kind === "markdown") {
    const lines = it.raw.split("\n").filter((l) => l.trim().length > 0);
    let h = 10;
    for (const l of lines) {
      const t = l.trim();
      if (/^#{1,4}\s+/.test(t)) h += 28;
      else if (t.includes("|")) h += 26;
      else h += 24;
    }
    return h;
  }
  const d = it.parsed || {};
  const hd = d.title || d.unit ? 28 : 0;
  switch (it.blockType) {
    case "kv":
      return hd + (d.kpi ? 58 : 0) + (Array.isArray(d.rows) ? d.rows.length * 26 : 0) + 10;
    case "kpis": {
      const cols = Math.max(1, Number(d.cols || 1));
      const rows = Math.ceil((Array.isArray(d.items) ? d.items.length : 1) / cols);
      return rows * 68 + 8;
    }
    case "callout": {
      const bullets = Array.isArray(d.bullets) ? d.bullets.length * 24 : 0;
      const bodyLines = d.body ? Math.max(1, Math.ceil(String(d.body).length / 45)) * 22 : 0;
      return 30 + (d.tag ? 18 : 0) + (d.title ? 24 : 0) + bodyLines + bullets + (d.source ? 20 : 0);
    }
    case "analysis": {
      const items = Array.isArray(d.items) ? d.items : [];
      let h = hd + 10;
      for (const it of items) {
        const body = Array.isArray(it) ? it[1] : it?.body ?? it?.text ?? "";
        h += 32 + Math.max(1, Math.ceil(String(body).length / 32)) * 24;
      }
      return h;
    }
    case "qa": {
      const items = Array.isArray(d.items) ? d.items : [];
      let h = hd + 10;
      for (const it of items) {
        const a = String(it?.a ?? "");
        h += 42 + Math.max(1, Math.ceil(a.length / 34)) * 23 + (it?.note ? 26 : 0);
      }
      return h;
    }
    case "flow":
      return hd + 84;
    case "barlist":
      return hd + (Array.isArray(d.items) ? d.items.length * 30 : 0) + 12;
    case "catbar":
      return hd + (Array.isArray(d.bars) ? d.bars.length * 36 : 0) + 28;
    case "matrix":
    case "vs":
      return hd + 36 + (Array.isArray(d.rows) ? d.rows.length * 28 : 0);
    case "signposts":
      return hd + 112;
    default:
      return 64;
  }
}

export interface ChartMount {
  domId: string;
  pageLabel: string;
  slotIndex: number;
  spec: CompiledPlotlySpec;
}

export interface OutlineEntry {
  index: number;
  label: string;
  startLine: number;
  level: number;
  layoutId: string;
  isCover: boolean;
  isSection: boolean;
  title: string;
  sectionNumber?: string;
}

export interface CompiledReadout {
  theme: ThemeSpec;
  cssVarsStyle: string;
  pagesHtml: string[];
  outline: OutlineEntry[];
  charts: ChartMount[];
  diagnostics: Diagnostic[];
}

function buildOutlineEntry(pg: PageAST): OutlineEntry {
  let title = pg.title || "";
  let sectionNumber: string | undefined;
  const special = pg.slots.flat().find((it) => it.kind === "block" && (it.blockType === "cover" || it.blockType === "section"));
  if (special && special.kind === "block") {
    if (!title && special.parsed?.title) title = String(special.parsed.title);
    if (special.blockType === "section" && special.parsed?.number) {
      sectionNumber = String(special.parsed.number);
    }
  }
  const isCover = pg.layoutId === "cover";
  const isSection = pg.layoutId === "section";
  return {
    index: pg.index,
    label: pg.label,
    startLine: pg.startLine,
    level: isCover || isSection ? 1 : 2,
    layoutId: pg.layoutId,
    isCover,
    isSection,
    title: title || pg.label,
    sectionNumber,
  };
}

export function compileReadout(readout: ReadoutAST, themeOverride?: string): CompiledReadout {
  ensureBuiltinsRegistered();
  const diagnostics = validateReadout(readout);
  const themeId = themeOverride || readout.themeId;
  const theme = ThemeRegistry.get(themeId) || LIGHT_THEME;
  const vars = themeToCssVars(theme);
  const cssVarsStyle = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");

  const charts: ChartMount[] = [];
  const usedIds = new Set<string>();
  const totalPages = readout.pages.length;
  const pagesHtml = readout.pages.map((pg) => compilePage(pg, totalPages, theme, charts, readout.frontmatter.chartEngine === "echarts", usedIds));
  const outline = readout.pages.map(buildOutlineEntry);

  return {
    theme,
    cssVarsStyle,
    pagesHtml,
    outline,
    charts,
    diagnostics,
  };
}

function compilePage(
  page: PageAST,
  totalPages: number,
  theme: ThemeSpec,
  charts: ChartMount[], useECharts: boolean, usedIds: Set<string>
): string {
  const layout = LayoutRegistry.get(page.layoutId) || LayoutRegistry.get("single")!;
  const hasTakeaway = Boolean(page.takeaway);
  const explicitPageId = page.pageId ? sanitizeId(page.pageId) : "";
  const pageId = uniqueId(explicitPageId ? `ro-p-${explicitPageId}` : `ro-p-${shortHash(pageAnchorSeed(page))}`, usedIds);

  const slotHtmls = page.slots.slice(0, layout.slots).map((slotItems, sIdx) => {
    const slotDim = layout.slotDims[sIdx] || layout.slotDims[0];
    const visualItemCount = slotItems.filter(isVisualSlotItem).length;
    const gapBudget = Math.max(0, slotItems.length - 1) * 12;
    const siblingHeightEstPx =
      visualItemCount > 0
        ? slotItems.reduce((sum, it) => sum + estimateSiblingHeight(it), 0) + gapBudget
        : 0;
    const ctx: RenderContext = {
      theme,
      slotDim,
      hasTakeaway,
      pageIndex: page.index,
      slotIndex: sIdx,
      siblingHeightEstPx,
      visualItemCount,
    };

    const innerParts = slotItems.map((item, itemIdx) => {
      if (item.kind === "markdown") {
        const mdId = uniqueId(`${pageId}-md-${shortHash(item.raw.trim().slice(0, 80))}`, usedIds);
        return `<div id="${mdId}" class="ro-md">${renderMarkdown(item.raw)}</div>`;
      }
      if (item.kind === "block") {
        if (item.parseError) {
          return `<div class="ro-err">YAML Error in block:${escapeHtml(item.blockType)} — ${escapeHtml(item.parseError)}</div>`;
        }
        const bSpec = BlockRegistry.get(item.blockType);
        if (!bSpec) {
          return `<div class="ro-err">Unknown block:${escapeHtml(item.blockType)}</div>`;
        }
        const explicitBlkId = typeof item.parsed?.id === "string" ? sanitizeId(item.parsed.id) : "";
        const blkSeed = `${item.blockType}:${item.parsed?.title || item.parsed?.tag || ""}`;
        const blkId = uniqueId(explicitBlkId ? `ro-b-${explicitBlkId}` : `${pageId}-b-${shortHash(blkSeed)}`, usedIds);
        return attachRootId(bSpec.renderHtml(item.parsed, ctx), blkId);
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
        if (item.chartType === "echarts" || (useECharts && item.chartType !== "plotly")) {
          compiled.option = item.chartType === "echarts" ? {...chartDefaults(theme), ...item.parsed.option} : semanticOption(item.chartType, compiled, theme);
          compiled.widthPx = ctx.slotDim.widthPx;
          compiled.data = [];
          compiled.layout = {};
          compiled.config = {};
        }
        const explicitChartId = typeof item.parsed?.id === "string" ? sanitizeId(item.parsed.id) : "";
        const chartSeed = `${item.chartType}:${compiled.title || item.parsed?.title || `${sIdx}-${itemIdx}`}`;
        const domId = uniqueId(explicitChartId ? `ro-c-${explicitChartId}` : `${pageId}-c-${shortHash(chartSeed)}`, usedIds);
        charts.push({
          domId,
          pageLabel: page.label,
          slotIndex: sIdx + 1,
          spec: compiled,
        });
        const plotDiv = `<div id="${domId}" class="ro-plot" data-ro-height="${compiled.heightPx}" style="width:100%;height:${compiled.heightPx}px;"></div>`;
        if (compiled.title || compiled.unit) {
          return `<div id="${domId}-exhibit" class="ro-exhibit">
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

    return `<div id="${pageId}-s${sIdx + 1}" class="ro-slot ro-slot-${sIdx + 1}">${innerParts.join("\n")}</div>`;
  });

  if (layout.chromeless) {
    return `<section id="${pageId}" class="ro-page is-chromeless" data-page="${page.label}" data-index="${page.index}">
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

  const titleHtml = page.title ? `<h2 id="${pageId}-title" class="ro-action-title">${renderInline(page.title)}</h2>` : "";
  const subHtml = page.subtitle ? `<div class="ro-subtitle">${renderInline(page.subtitle)}</div>` : "";

  const takeawayHtml = page.takeaway
    ? `<div id="${pageId}-takeaway" class="ro-sowhat${page.takeaway.tone !== "neutral" ? ` is-${page.takeaway.tone}` : ""}">
        ${page.takeaway.tag ? `<span class="ro-sowhat-tag">${escapeHtml(page.takeaway.tag)}</span>` : ""}
        <span class="ro-sowhat-txt">${renderInline(page.takeaway.text)}</span>
      </div>`
    : "";

  const footerHtml = `<footer class="ro-footer">
    <span class="ro-footer-src">${page.sourceLeft ? renderInline(page.sourceLeft) : ""}</span>
    <span class="ro-footer-right">
      ${page.sourceRight ? `<span class="ro-footer-note">${renderInline(page.sourceRight)}</span>` : ""}
      <span class="ro-pagenum">${page.index + 1} / ${totalPages}</span>
    </span>
  </footer>`;

  return `<section id="${pageId}" class="ro-page" data-page="${page.label}" data-index="${page.index}">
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
