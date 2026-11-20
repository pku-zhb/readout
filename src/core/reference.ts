import { ensureBuiltinsRegistered } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import type { BlockSpec, ChartSpec, SlotDimension } from "./types";

const BODY_FONT_PX = 15;
const BODY_LINE_HEIGHT_PX = 24; // 15px * 1.6
const TABLE_HEADER_PX = 34;
const TABLE_ROW_PX = 29;

function formatSlotCapacity(d: SlotDimension, index: number): string {
  const cjkPerLine = Math.max(8, Math.floor(d.widthPx / BODY_FONT_PX));
  const lines = Math.max(3, Math.floor(d.heightPx / BODY_LINE_HEIGHT_PX));
  const rows = Math.max(2, Math.floor((d.heightPx - TABLE_HEADER_PX) / TABLE_ROW_PX));
  return `S${index + 1} ${d.widthPx}×${d.heightPx}px (~${cjkPerLine} CJK/line × ${lines} lines, or ~${rows} table rows)`;
}

function fieldLines(spec: BlockSpec | ChartSpec): string[] {
  if (!spec.fields?.length) {
    const req = spec.requiredKeys?.length ? ` Required keys: ${spec.requiredKeys.map((k) => `\`${k}\``).join(", ")}.` : "";
    return [`No field schema registered.${req}`];
  }
  return spec.fields.map(
    (f) => `- \`${f.key}\`${f.required ? " **(required)**" : ""} — \`${f.type}\` — ${f.desc}`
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
    "Slot capacities are computed at the default 15px body size without a `@takeaway` strip (a `@takeaway` uses ~52px of height). Overflowing text or tables auto-shrink and continue onto a follow-up page.",
    ""
  );
  for (const l of LayoutRegistry.list()) {
    const dims = l.slotDims.map((d, i) => formatSlotCapacity(d, i)).join("; ");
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
