import type { BlockSpec, ChartSpec, LayoutSpec, ThemeSpec } from "./types";

class Registry<T extends { id: string }> {
  private items = new Map<string, T>();
  private aliases = new Map<string, string>();

  register(item: T): void {
    this.items.set(item.id, item);
  }

  /** Map a legacy or alternate id to a canonical registered id without listing it in `list()` / `ids()`. */
  alias(fromId: string, toId: string): void {
    this.aliases.set(fromId, toId);
  }

  get(id: string): T | undefined {
    const direct = this.items.get(id);
    if (direct) return direct;
    const target = this.aliases.get(id);
    return target ? this.items.get(target) : undefined;
  }

  has(id: string): boolean {
    if (this.items.has(id)) return true;
    const target = this.aliases.get(id);
    return target ? this.items.has(target) : false;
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
