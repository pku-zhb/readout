import { LayoutRegistry } from "./registries";
import type { LayoutSpec } from "./types";

/**
 * Standard 1280 x 720 page geometry:
 * Horizontal padding: 48px left + 48px right -> Content width = 1184px.
 * Vertical: Top header (~92px) + Footer (~38px) -> Standard workspace height = ~540px
 * (or ~480px when a `@takeaway` bottom strip is present).
 */
export const BUILTIN_LAYOUTS: LayoutSpec[] = [
  {
    id: "cover",
    name: "Flagship Cover",
    description: "Full-bleed flagship report cover with title, subtitle, KPI strip, and metadata.",
    slots: 1,
    cssClass: "ro-layout-cover",
    slotDims: [{ widthPx: 1168, heightPx: 640 }],
    chromeless: true,
  },
  {
    id: "section",
    name: "Chapter / Section Divider",
    description: "Full-bleed chapter divider breaking long Readouts into clear thematic parts or appendix.",
    slots: 1,
    cssClass: "ro-layout-section",
    slotDims: [{ widthPx: 1168, heightPx: 640 }],
    chromeless: true,
  },
  {
    id: "single",
    name: "Full-Width Single Exhibit",
    description: "Single full-width chart, matrix, or table spanning 1184px.",
    slots: 1,
    cssClass: "ro-layout-single",
    slotDims: [{ widthPx: 1184, heightPx: 460 }],
  },
  {
    id: "split-60-40",
    name: "Asymmetric 60 / 40 Split",
    description: "Primary exhibit on left (61.5%) + analytical KPI/KV commentary rail on right (36%).",
    slots: 2,
    cssClass: "ro-layout-split-60-40",
    slotDims: [
      { widthPx: 728, heightPx: 460 },
      { widthPx: 426, heightPx: 460 },
    ],
  },
  {
    id: "split-56-44",
    name: "Asymmetric 56 / 44 Split",
    description: "Balanced split for chart left (55.5%) + dense table, matrix, or BarList right (42%).",
    slots: 2,
    cssClass: "ro-layout-split-56-44",
    slotDims: [
      { widthPx: 657, heightPx: 460 },
      { widthPx: 497, heightPx: 460 },
    ],
  },
  {
    id: "split-50-50",
    name: "Symmetric Two Columns",
    description: "Equal 50 / 50 split for twin charts or before/after comparisons.",
    slots: 2,
    cssClass: "ro-layout-split-50-50",
    slotDims: [
      { widthPx: 580, heightPx: 460 },
      { widthPx: 580, heightPx: 460 },
    ],
  },
  {
    id: "split-40-60",
    name: "Left Rail 40 / Right Exhibit 60",
    description: "Thesis/KPI rail on left (36%) + wide chart/table on right (61.5%).",
    slots: 2,
    cssClass: "ro-layout-split-40-60",
    slotDims: [
      { widthPx: 426, heightPx: 460 },
      { widthPx: 728, heightPx: 460 },
    ],
  },
  {
    id: "top-bottom",
    name: "Stacked Top Main + Bottom Strip",
    description: "Upper main zone (e.g. split or chart) + lower full-width mechanism flow or signpost strip.",
    slots: 2,
    cssClass: "ro-layout-top-bottom",
    slotDims: [
      { widthPx: 1184, heightPx: 335 },
      { widthPx: 1184, heightPx: 130 },
    ],
  },
  {
    id: "asym-flow",
    name: "60/40 Top + Full-Width Bottom Strip (3 Slots)",
    description: "Slot 1: Left chart (61.5%) | Slot 2: Right rail (36%) | Slot 3: Full-width bottom flow/signpost strip.",
    slots: 3,
    cssClass: "ro-layout-asym-flow",
    slotDims: [
      { widthPx: 728, heightPx: 350 },
      { widthPx: 426, heightPx: 350 },
      { widthPx: 1184, heightPx: 105 },
    ],
  },
  {
    id: "pillars-3",
    name: "Three Thesis Pillars",
    description: "Three equal hairline-ruled vertical columns.",
    slots: 3,
    cssClass: "ro-layout-pillars-3",
    slotDims: [
      { widthPx: 381, heightPx: 460 },
      { widthPx: 381, heightPx: 460 },
      { widthPx: 381, heightPx: 460 },
    ],
  },
  {
    id: "pillars-4",
    name: "Four Thesis Pillars",
    description: "Four equal hairline-ruled executive summary columns.",
    slots: 4,
    cssClass: "ro-layout-pillars-4",
    slotDims: [
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 },
      { widthPx: 284, heightPx: 460 },
    ],
  },
  {
    id: "bento-2x2",
    name: "2×2 Analytical Grid",
    description: "Four-quadrant 2×2 grid for multi-chart or multi-dimension comparison.",
    slots: 4,
    cssClass: "ro-layout-bento-2x2",
    slotDims: [
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 },
      { widthPx: 580, heightPx: 222 },
    ],
  },
];

export function registerBuiltinLayouts(): void {
  for (const l of BUILTIN_LAYOUTS) {
    LayoutRegistry.register(l);
  }
}

export function inferDefaultLayout(
  slotCount: number,
  isFirstPage: boolean,
  hasCoverBlock: boolean,
  hasSectionBlock = false
): string {
  if (hasCoverBlock) return "cover";
  if (hasSectionBlock) return "section";
  if (isFirstPage && slotCount === 1) return "single";
  if (slotCount === 1) return "single";
  if (slotCount === 2) return "split-56-44";
  if (slotCount === 3) return "pillars-3";
  if (slotCount === 4) return "pillars-4";
  return "single";
}
