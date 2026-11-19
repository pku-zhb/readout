import { ensureBuiltinsRegistered } from "./parser";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import type { BlockSpec, ChartSpec } from "./types";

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
    "````markdown",
    `\`\`\`${prefix}:${spec.id}`,
    spec.example,
    "```",
    "````",
    "",
  ];
}

/**
 * Component reference generated from the live registries. This is the authoritative list of
 * themes, layouts, blocks, charts, and their keys; the deployed skill copy is built from it.
 */
export function renderComponentReference(): string {
  ensureBuiltinsRegistered();
  const out: string[] = [];

  out.push("## Themes (`theme:` in frontmatter)", "");
  for (const t of ThemeRegistry.list()) {
    out.push(`- \`${t.id}\` — ${t.name}${t.isDark ? " (dark)" : ""}. ${t.description}`);
  }

  out.push("", "## Layouts (`@layout:`)", "");
  out.push("Slot sizes are the default chart budget in px (width × height) without a `@takeaway` strip; a `@takeaway` takes 52px of chart height.", "");
  for (const l of LayoutRegistry.list()) {
    const dims = l.slotDims.map((d, i) => `S${i + 1} ${d.widthPx}×${d.heightPx}`).join(", ");
    out.push(`- \`${l.id}\` — ${l.slots} slot${l.slots > 1 ? "s" : ""} (${dims})${l.chromeless ? ", no header/footer" : ""}. ${l.description}`);
  }

  out.push("", "## Blocks (```` ```block:<id> ````)", "");
  for (const b of BlockRegistry.list()) out.push(...componentSection("block", b));

  out.push("## Charts (```` ```chart:<id> ````)", "");
  out.push("Every chart accepts `title`, `unit`, and `height`. Charts render with the bundled Plotly and take theme colors automatically.", "");
  for (const c of ChartRegistry.list()) out.push(...componentSection("chart", c));

  return out.join("\n").trimEnd() + "\n";
}

/** Back-compat alias used by `doctor --catalog` and the plugin API. */
export const exportCatalogMarkdown = renderComponentReference;
