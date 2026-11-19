import type { BlockSpec, ChartSpec, LayoutSpec, ThemeSpec } from "./types";

class Registry<T extends { id: string }> {
  private items = new Map<string, T>();

  register(item: T): void {
    this.items.set(item.id, item);
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  has(id: string): boolean {
    return this.items.has(id);
  }

  list(): T[] {
    return Array.from(this.items.values());
  }

  ids(): string[] {
    return Array.from(this.items.keys());
  }
}

export const ThemeRegistry = new Registry<ThemeSpec>();
export const LayoutRegistry = new Registry<LayoutSpec>();
export const BlockRegistry = new Registry<BlockSpec>();
export const ChartRegistry = new Registry<ChartSpec>();

export function exportCatalogMarkdown(): string {
  const lines: string[] = [];
  lines.push("# IB Deck Registry Catalog\n");

  lines.push("## 1. Themes (`theme: <id>` in frontmatter)");
  for (const t of ThemeRegistry.list()) {
    lines.push(`- \`${t.id}\` — **${t.name}**: ${t.description}`);
  }

  lines.push("\n## 2. Layouts (`@layout: <id>` per slide, separate slots with `+++`)");
  for (const l of LayoutRegistry.list()) {
    const dims = l.slotDims.map((d, i) => `S${i + 1}:${d.widthPx}×${d.heightPx}`).join(", ");
    lines.push(`- \`${l.id}\` (${l.slots} slot${l.slots > 1 ? "s" : ""}, ${dims}) — ${l.description}`);
  }

  lines.push("\n## 3. Semantic Blocks (` ```block:<id> `) ");
  for (const b of BlockRegistry.list()) {
    lines.push(`- \`block:${b.id}\` — ${b.summary}`);
  }

  lines.push("\n## 4. Chart Compilers (` ```chart:<id> `)");
  for (const c of ChartRegistry.list()) {
    lines.push(`- \`chart:${c.id}\` — ${c.summary}`);
  }

  return lines.join("\n");
}
