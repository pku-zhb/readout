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
    name: "Cover",
    description: "Full-bleed chromeless canvas (no header or footer).",
    slots: 1,
    cssClass: "ro-layout-cover",
    slotDims: [{ widthPx: 1168, heightPx: 640 }],
    chromeless: true,
  },
  {
    id: "section",
    name: "Section Divider",
    description: "Full-bleed chromeless divider canvas (no header or footer).",
    slots: 1,
    cssClass: "ro-layout-section",
    slotDims: [{ widthPx: 1168, heightPx: 640 }],
    chromeless: true,
  },
  {
    id: "single",
    name: "Single Column",
    description: "One full-width slot (1184px).",
    slots: 1,
    cssClass: "ro-layout-single",
    slotDims: [{ widthPx: 1184, heightPx: 468 }],
  },
  {
    id: "text-2col",
    name: "Two-Column Text",
    description: "Two equal reading columns (48.5% / 48.5%) separated by a vertical hairline.",
    slots: 2,
    cssClass: "ro-layout-text-2col",
    slotDims: [
      { widthPx: 572, heightPx: 468 },
      { widthPx: 572, heightPx: 468 },
    ],
  },
  {
    id: "split-60-40",
    name: "60 / 40 Split",
    description: "Left slot 61.5%, right slot 36%.",
    slots: 2,
    cssClass: "ro-layout-split-60-40",
    slotDims: [
      { widthPx: 728, heightPx: 468 },
      { widthPx: 426, heightPx: 468 },
    ],
  },
  {
    id: "split-56-44",
    name: "56 / 44 Split",
    description: "Left slot 55.5%, right slot 42% (wide commentary, table, or exhibit column).",
    slots: 2,
    cssClass: "ro-layout-split-56-44",
    slotDims: [
      { widthPx: 657, heightPx: 468 },
      { widthPx: 497, heightPx: 468 },
    ],
  },
  {
    id: "split-50-50",
    name: "50 / 50 Split",
    description: "Two equal columns (50% / 50%).",
    slots: 2,
    cssClass: "ro-layout-split-50-50",
    slotDims: [
      { widthPx: 580, heightPx: 468 },
      { widthPx: 580, heightPx: 468 },
    ],
  },
  {
    id: "split-40-60",
    name: "40 / 60 Split",
    description: "Left slot 36%, right slot 61.5%.",
    slots: 2,
    cssClass: "ro-layout-split-40-60",
    slotDims: [
      { widthPx: 426, heightPx: 468 },
      { widthPx: 728, heightPx: 468 },
    ],
  },
  {
    id: "top-bottom",
    name: "Top + Bottom Strip",
    description: "Full-width upper slot + full-width lower strip.",
    slots: 2,
    cssClass: "ro-layout-top-bottom",
    slotDims: [
      { widthPx: 1184, heightPx: 335 },
      { widthPx: 1184, heightPx: 130 },
    ],
  },
  {
    id: "asym-flow",
    name: "60/40 Top + Bottom Strip",
    description: "Slot 1 left (61.5%), slot 2 right (36%), slot 3 full-width bottom strip.",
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
    name: "Three Columns",
    description: "Three equal columns (381px each). [Not recommended — poor vertical space efficiency; prefer asym-flow, hero-top, or split-56-44.]",
    slots: 3,
    cssClass: "ro-layout-pillars-3",
    slotDims: [
      { widthPx: 381, heightPx: 468 },
      { widthPx: 381, heightPx: 468 },
      { widthPx: 381, heightPx: 468 },
    ],
  },
  {
    id: "pillars-4",
    name: "Four Columns",
    description: "Four equal narrow columns (284px each).",
    slots: 4,
    cssClass: "ro-layout-pillars-4",
    slotDims: [
      { widthPx: 284, heightPx: 468 },
      { widthPx: 284, heightPx: 468 },
      { widthPx: 284, heightPx: 468 },
      { widthPx: 284, heightPx: 468 },
    ],
  },
  {
    id: "bento-2x2",
    name: "2×2 Grid",
    description: "Four-quadrant 2×2 grid (580×222px each).",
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
  if (slotCount === 3) return "asym-flow";
  if (slotCount === 4) return "bento-2x2";
  return "single";
}
