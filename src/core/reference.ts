import { ensureBuiltinsRegistered } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import type { BlockSpec, ChartSpec, LayoutSpec, SlotDimension } from "./types";

const BODY_FONT_PX = 15;
const BODY_LINE_HEIGHT_PX = 24; // 15px * 1.6
const TABLE_HEADER_PX = 34;
const TABLE_ROW_PX = 29;
const CONTENT_WORKSPACE_HEIGHT_PX = 590;
const BENTO_ROW_HEIGHT_PX = 285;

function formatSlotCapacity(d: SlotDimension, index: number, heightOverride?: number): string {
  const heightPx = heightOverride ?? d.heightPx;
  const cjkPerLine = Math.max(8, Math.floor(d.widthPx / BODY_FONT_PX));
  const lines = Math.max(3, Math.floor(heightPx / BODY_LINE_HEIGHT_PX));
  const rows = Math.max(2, Math.floor((heightPx - TABLE_HEADER_PX) / TABLE_ROW_PX));
  return `S${index + 1} ${d.widthPx}×${heightPx}px (~${cjkPerLine} CJK/line × ${lines} lines, or ~${rows} table rows)`;
}

function formatLayoutCapacity(l: LayoutSpec): string {
  if (l.id === "top-bottom") {
    const w = l.slotDims[0]?.widthPx ?? 1184;
    const cjkPerLine = Math.max(8, Math.floor(w / BODY_FONT_PX));
    const totalLines = Math.floor(CONTENT_WORKSPACE_HEIGHT_PX / BODY_LINE_HEIGHT_PX);
    const totalRows = Math.floor((CONTENT_WORKSPACE_HEIGHT_PX - TABLE_HEADER_PX) / TABLE_ROW_PX);
    return `S1 & S2 each ${w}px wide, dynamically sharing ~${CONTENT_WORKSPACE_HEIGHT_PX}px total height (~${cjkPerLine} CJK/line × ~${totalLines} lines, or ~${totalRows} table rows combined; e.g., 5 compact bullets in S1 leave ~440px / ~14 table rows for S2)`;
  }
  if (l.id === "asym-flow") {
    const [s1, s2, s3] = l.slotDims;
    return `S1 ${s1.widthPx}px, S2 ${s2.widthPx}px, S3 ${s3.widthPx}px wide, dynamically sharing ~${CONTENT_WORKSPACE_HEIGHT_PX}px total height between top row (S1/S2) and bottom strip (S3)`;
  }
  if (l.id === "bento-2x2") {
    return l.slotDims.map((d, i) => formatSlotCapacity(d, i, BENTO_ROW_HEIGHT_PX)).join("; ");
  }
  if (!l.chromeless) {
    return l.slotDims.map((d, i) => formatSlotCapacity(d, i, CONTENT_WORKSPACE_HEIGHT_PX)).join("; ");
  }
  return l.slotDims.map((d, i) => formatSlotCapacity(d, i)).join("; ");
}

function fieldLines(spec: BlockSpec | ChartSpec): string[] {
  if (!spec.fields?.length) {
    const req = spec.requiredKeys?.length ? ` Required keys: ${spec.requiredKeys.map((k) => `\`${k}\``).join(", ")}.` : "";
    return [`No field schema registered.${req}`];
  }
  return spec.fields.map(
    (f) => `- \`${f.key}\`${f.required ? " **(required)**" : ""}${f.deprecated ? " *(deprecated)*" : ""} — \`${f.type}\` — ${f.desc}`
  );
}

function componentSection(prefix: "block" | "chart", spec: BlockSpec | ChartSpec): string[] {
  return [
    `### \`${prefix}:${spec.id}\``,
    "",
    spec.summary,
    "",
    ...fieldLines(spec),
    "",
  ];
}

/**
 * Component reference generated from the live registries (pure syntax, schemas, and slot capacities;
 * intentionally omits canned examples so the reference does not steer layout or content choices).
 */
export function renderComponentReference(): string {
  ensureBuiltinsRegistered();
  const out: string[] = [];

  out.push("## Themes (`theme:` in frontmatter)", "");
  for (const t of ThemeRegistry.list()) {
    out.push(`- \`${t.id}\` — ${t.name}${t.isDark ? " (dark)" : ""}. ${t.description}`);
  }

  out.push("", "## Layouts (`@layout:`)", "");
  out.push(
    "Slot capacities reflect the live 1280×720 content workspace (~590px tall) at the default 15px body / 12.2px table sizes. Overflowing text or tables auto-shrink and continue onto a follow-up page.",
    ""
  );
  for (const l of LayoutRegistry.list()) {
    const dims = formatLayoutCapacity(l);
    out.push(`- \`${l.id}\` — ${l.slots} slot${l.slots > 1 ? "s" : ""}${l.chromeless ? ", chromeless" : ""}. ${l.description} Capacity: ${dims}.`);
  }

  out.push("", "## Blocks (```` ```block:<id> ````)", "");
  for (const b of BlockRegistry.list()) out.push(...componentSection("block", b));

  out.push("## Charts (```` ```chart:<id> ````)", "");
  out.push(
    "Every chart accepts `title`, `unit`, `height`, and `notes`. Charts render with bundled Plotly and inherit theme colors automatically.",
    ""
  );
  for (const c of ChartRegistry.list()) out.push(...componentSection("chart", c));

  return out.join("\n").trimEnd() + "\n";
}
