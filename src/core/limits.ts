import type { Diagnostic } from "./types";

export const PAGE_WIDTH_PX = 1280;
export const PAGE_HEIGHT_PX = 720;
/** Sub-pixel rounding allowance before a page counts as overflowing. */
export const OVERFLOW_TOLERANCE_PX = 2;

export interface PageMeasure {
  label: string;
  chromeless: boolean;
  heightPx: number;
  widthPx: number;
}

/**
 * Measure the natural content size of every rendered `section.ro-page` under `root`.
 *
 * Shared by the Obsidian view and the CLI Doctor so both apply one rule. Doctor serializes
 * this function with `Function.prototype.toString()` and runs it inside Obsidian, so it must
 * stay self-contained: no references to imports or module-level identifiers.
 *
 * Measurement temporarily releases the fixed 720px height so content can grow, then reads
 * layout offsets (unaffected by the view's CSS `transform: scale`).
 */
export function measurePages(root: ParentNode): PageMeasure[] {
  const FOOTER_RESERVE = 40;
  const out: PageMeasure[] = [];
  const sections = Array.from(root.querySelectorAll("section.ro-page")) as HTMLElement[];
  for (const sec of sections) {
    const chromeless = sec.classList.contains("is-chromeless");
    const prevHeight = sec.style.height;
    const prevMin = sec.style.minHeight;
    sec.style.height = "auto";
    sec.style.minHeight = "720px";
    let maxBottom = 0;
    const parts = chromeless ? ".ro-workspace" : ".ro-header, .ro-workspace, .ro-sowhat";
    for (const child of Array.from(sec.querySelectorAll(parts)) as HTMLElement[]) {
      if (child.parentElement !== sec || child.offsetHeight <= 0) continue;
      maxBottom = Math.max(maxBottom, child.offsetTop + child.offsetHeight);
    }
    const widthPx = Math.round(sec.scrollWidth);
    sec.style.height = prevHeight;
    sec.style.minHeight = prevMin;
    out.push({
      label: sec.getAttribute("data-page") || "Page",
      chromeless,
      heightPx: Math.round(chromeless ? maxBottom : maxBottom + FOOTER_RESERVE),
      widthPx,
    });
  }
  return out;
}

/** Convert page measurements into the canonical overflow diagnostics (ERROR in every consumer). */
export function overflowDiagnostics(measures: PageMeasure[]): Diagnostic[] {
  const diags: Diagnostic[] = [];
  for (const m of measures) {
    if (m.heightPx > PAGE_HEIGHT_PX + OVERFLOW_TOLERANCE_PX) {
      const over = m.heightPx - PAGE_HEIGHT_PX;
      diags.push({
        severity: "ERROR",
        code: "PAGE_OVERFLOW_Y",
        location: m.label,
        message: `Page content reaches ${m.heightPx}px (+${over}px over the ${PAGE_HEIGHT_PX}px canvas).`,
        fix: `Reduce chart \`height\` by ~${over + 8}px, drop rows, or move content to another page.`,
      });
    }
    if (m.widthPx > PAGE_WIDTH_PX + OVERFLOW_TOLERANCE_PX) {
      diags.push({
        severity: "ERROR",
        code: "PAGE_OVERFLOW_X",
        location: m.label,
        message: `Page content width reaches ${m.widthPx}px (+${m.widthPx - PAGE_WIDTH_PX}px over ${PAGE_WIDTH_PX}px).`,
        fix: "Shorten wide table headers or cell text, or use a wider layout.",
      });
    }
  }
  return diags;
}
