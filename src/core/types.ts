export type Tone = "neutral" | "em" | "pos" | "neg" | "warn";

export interface ThemeSpec {
  id: string;
  name: string;
  description: string;
  isDark: boolean;
  tokens: {
    canvas: string;
    surface: string;
    subtle: string;
    tint: string;
    coverBg: string;
    coverText: string;
    coverSub: string;
    coverAccent: string;
    primary: string;
    secondary: string;
    sky: string;
    ink: string;
    body: string;
    muted: string;
    rule: string;
    hairline: string;
    pos: string;
    posBg: string;
    posBorder: string;
    neg: string;
    negBg: string;
    negBorder: string;
    warn: string;
    warnBg: string;
    warnBorder: string;
    fontSans: string;
    fontMono: string;
  };
  chartPalette: {
    colorway: string[];
    plotBg: string;
    gridColor: string;
    axisColor: string;
    textColor: string;
    mutedText: string;
    paleBar: string;
    hoverBg: string;
    hoverText: string;
    badgeBg: string;
  };
}

export interface SlotDimension {
  widthPx: number;
  heightPx: number;
}

export interface LayoutSpec {
  id: string;
  name: string;
  description: string;
  slots: number;
  /** CSS class applied to `.ro-workspace` */
  cssClass: string;
  /** Default slot dimensions (assuming standard header + optional takeaway) */
  slotDims: SlotDimension[];
  /** Whether this layout hides standard content page header/footer chrome (e.g. `cover`) */
  chromeless?: boolean;
}

export interface RenderContext {
  theme: ThemeSpec;
  slotDim: SlotDimension;
  hasTakeaway: boolean;
  pageIndex: number;
  slotIndex: number;
  /** Estimated height (px) already consumed by non-chart/non-image sibling items in the same slot. */
  siblingHeightEstPx?: number;
  /** Number of visual items (charts/images) sharing the remaining height in the same slot. */
  visualItemCount?: number;
}

/** Coarse YAML value kind used by the validator. `string` also accepts numbers (YAML auto-typing). */
export type FieldKind = "string" | "number" | "boolean" | "list" | "map" | "any";

/** One documented top-level key of a `block:` / `chart:` YAML body. This is the DSL contract. */
export interface FieldSpec {
  key: string;
  kind: FieldKind;
  /** Human-readable type signature shown in the reference, e.g. `[label, value, tone?][]`. */
  type: string;
  required?: boolean;
  deprecated?: boolean;
  desc: string;
}

export interface BlockSpec {
  id: string;
  summary: string;
  /** Full list of accepted top-level keys. Unknown keys are reported by the validator. */
  fields?: FieldSpec[];
  /** Legacy: derived from `fields` when present. */
  requiredKeys?: string[];
  example: string;
  validate?: (data: any) => string[];
  renderHtml: (data: any, ctx: RenderContext) => string;
}

export interface CompiledPlotlySpec {
  option?: Record<string, any>;
  widthPx?: number;
  title?: string;
  unit?: string;
  heightPx: number;
  data: any[];
  layout: Record<string, any>;
  config: Record<string, any>;
}

export interface ChartSpec {
  id: string;
  summary: string;
  fields?: FieldSpec[];
  requiredKeys?: string[];
  example: string;
  validate?: (data: any) => string[];
  compile: (data: any, ctx: RenderContext) => CompiledPlotlySpec;
}

export type SlotItem =
  | { kind: "markdown"; raw: string; line: number }
  | { kind: "block"; blockType: string; rawYaml: string; parsed: any; parseError?: string; line: number }
  | { kind: "chart"; chartType: string; rawYaml: string; parsed: any; parseError?: string; line: number };

export interface TakeawaySpec {
  tone: Tone;
  tag: string;
  text: string;
}

export interface PageAST {
  index: number;
  label: string;
  startLine: number;
  pageId?: string;
  layoutId: string;
  explicitLayout: boolean;
  trackerLeft?: string;
  trackerRight?: string;
  title?: string;
  subtitle?: string;
  takeaway?: TakeawaySpec;
  sourceLeft?: string;
  sourceRight?: string;
  /** `@name:` lines that are not part of the DSL; reported by the validator and not rendered. */
  unknownDirectives?: { name: string; line: number }[];
  slots: SlotItem[][];
}

export interface ReadoutAST {
  frontmatter: Record<string, any>;
  isReadout: boolean;
  themeId: string;
  aspect: string;
  pages: PageAST[];
}

export interface Diagnostic {
  severity: "ERROR" | "WARN" | "INFO";
  code: string;
  location: string;
  message: string;
  fix: string;
}
