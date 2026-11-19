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
