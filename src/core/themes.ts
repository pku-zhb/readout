import { ThemeRegistry } from "./registries";
import type { ThemeSpec } from "./types";

const BASE_FONTS = {
  fontSans: '"Inter", "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif',
  fontMono: '"JetBrains Mono", "SF Mono", Menlo, Monaco, Consolas, monospace',
};

export const LIGHT_THEME: ThemeSpec = {
  id: "light",
  name: "Light",
  description: "Crisp white paper, Prussian Navy headers, hairline dividers, dark cover (default).",
  isDark: false,
  tokens: {
    ...BASE_FONTS,
    canvas: "#FFFFFF",
    surface: "#FFFFFF",
    subtle: "#F8FAFC",
    tint: "#F1F5F9",
    coverBg: "linear-gradient(155deg, #09172C 0%, #0F2544 65%, #153259 100%)",
    coverText: "#FFFFFF",
    coverSub: "#CBD5E1",
    coverAccent: "#93C5FD",
    primary: "#0B1F3A",
    secondary: "#1E40AF",
    sky: "#0284C7",
    ink: "#0F172A",
    body: "#334155",
    muted: "#64748B",
    rule: "#CBD5E1",
    hairline: "#E2E8F0",
    pos: "#0F766E",
    posBg: "#F0FDFA",
    posBorder: "#99F6E4",
    neg: "#B91C1C",
    negBg: "#FEF2F2",
    negBorder: "#FECACA",
    warn: "#B45309",
    warnBg: "#FFFBEB",
    warnBorder: "#FDE68A",
  },
  chartPalette: {
    colorway: ["#0B1F3A", "#2563EB", "#0F766E", "#0284C7", "#94A3B8", "#D97706", "#B91C1C"],
    plotBg: "#FFFFFF",
    gridColor: "#E2E8F0",
    axisColor: "#94A3B8",
    textColor: "#0F172A",
    mutedText: "#64748B",
    paleBar: "#CBD5E1",
    hoverBg: "#0B1F3A",
    hoverText: "#FFFFFF",
    badgeBg: "rgba(255,255,255,0.92)",
  },
};

export const DARK_THEME: ThemeSpec = {
  id: "dark",
  name: "Dark",
  description: "High-contrast obsidian-slate canvas with synchronized dark Plotly chart surfaces.",
  isDark: true,
  tokens: {
    ...BASE_FONTS,
    canvas: "#0B1220",
    surface: "#111C2E",
    subtle: "#162338",
    tint: "#1E2F4A",
    coverBg: "linear-gradient(155deg, #060B14 0%, #0F1E36 100%)",
    coverText: "#F8FAFC",
    coverSub: "#94A3B8",
    coverAccent: "#60A5FA",
    primary: "#F1F5F9",
    secondary: "#60A5FA",
    sky: "#38BDF8",
    ink: "#F8FAFC",
    body: "#CBD5E1",
    muted: "#94A3B8",
    rule: "#334155",
    hairline: "#1E293B",
    pos: "#34D399",
    posBg: "rgba(16, 185, 129, 0.14)",
    posBorder: "rgba(52, 211, 153, 0.35)",
    neg: "#FB7185",
    negBg: "rgba(244, 63, 94, 0.15)",
    negBorder: "rgba(251, 113, 133, 0.35)",
    warn: "#FBBF24",
    warnBg: "rgba(245, 158, 11, 0.15)",
    warnBorder: "rgba(251, 191, 36, 0.35)",
  },
  chartPalette: {
    colorway: ["#60A5FA", "#34D399", "#38BDF8", "#A78BFA", "#64748B", "#FBBF24", "#FB7185"],
    plotBg: "#111C2E",
    gridColor: "#1E293B",
    axisColor: "#475569",
    textColor: "#E2E8F0",
    mutedText: "#94A3B8",
    paleBar: "#475569",
    hoverBg: "#F8FAFC",
    hoverText: "#0F172A",
    badgeBg: "rgba(17,28,46,0.92)",
  },
};

/** Backward-compatible exports for older callers. */
export const GS_LIGHT_THEME = LIGHT_THEME;
export const DARK_BOARDROOM_THEME = DARK_THEME;

export function registerBuiltinThemes(): void {
  ThemeRegistry.register(LIGHT_THEME);
  ThemeRegistry.register(DARK_THEME);
  // Silent legacy aliases so existing notes keep working without cluttering the 2-theme list
  ThemeRegistry.alias("gs-light", "light");
  ThemeRegistry.alias("ms-editorial", "light");
  ThemeRegistry.alias("dark-boardroom", "dark");
}

/** Vault folder (relative to the vault root) scanned for custom theme JSON packs. */
export const CUSTOM_THEMES_DIR = "05 Obsidian/readout/themes";

/**
 * Register a custom theme pack. Missing keys fall back to `light`.
 * Returns the theme id, or throws when the pack has no string `id`.
 */
export function registerCustomTheme(parsed: any): string {
  if (!parsed || typeof parsed.id !== "string" || !parsed.id.trim()) {
    throw new Error("Custom theme JSON must contain a string `id`.");
  }
  const base = parsed.isDark ? DARK_THEME : LIGHT_THEME;
  ThemeRegistry.register({
    ...base,
    name: parsed.id,
    description: "Custom vault theme",
    ...parsed,
    tokens: { ...base.tokens, ...(parsed.tokens || {}) },
    chartPalette: { ...base.chartPalette, ...(parsed.chartPalette || {}) },
  });
  return parsed.id;
}

export function themeToCssVars(theme: ThemeSpec): Record<string, string> {
  const t = theme.tokens;
  return {
    "--ro-canvas": t.canvas,
    "--ro-surface": t.surface,
    "--ro-subtle": t.subtle,
    "--ro-tint": t.tint,
    "--ro-cover-bg": t.coverBg,
    "--ro-cover-text": t.coverText,
    "--ro-cover-sub": t.coverSub,
    "--ro-cover-accent": t.coverAccent,
    "--ro-primary": t.primary,
    "--ro-secondary": t.secondary,
    "--ro-sky": t.sky,
    "--ro-ink": t.ink,
    "--ro-body": t.body,
    "--ro-muted": t.muted,
    "--ro-rule": t.rule,
    "--ro-hairline": t.hairline,
    "--ro-pos": t.pos,
    "--ro-pos-bg": t.posBg,
    "--ro-pos-border": t.posBorder,
    "--ro-neg": t.neg,
    "--ro-neg-bg": t.negBg,
    "--ro-neg-border": t.negBorder,
    "--ro-warn": t.warn,
    "--ro-warn-bg": t.warnBg,
    "--ro-warn-border": t.warnBorder,
    "--ro-font-sans": t.fontSans,
    "--ro-font-mono": t.fontMono,
  };
}
