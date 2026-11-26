import type { Plugin } from "obsidian";
import { ECHARTS_VERSION } from "../core/build-info";

/** Shipped next to main.js by the build; never fetched from the network. */
export const ECHARTS_FILE = "echarts.min.js";

const GLOBAL_KEY = `__readoutECharts_${ECHARTS_VERSION.replace(/\./g, "_")}`;

let sourceCache: string | null = null;
let loading: Promise<any> | null = null;

/** Vault-relative path of the bundled ECharts file. */
export function echartsPath(plugin: Plugin): string {
  return `${plugin.manifest.dir}/${ECHARTS_FILE}`;
}

export async function readEChartsSource(plugin: Plugin): Promise<string> {
  if (sourceCache) return sourceCache;
  const path = echartsPath(plugin);
  if (!(await plugin.app.vault.adapter.exists(path))) {
    throw new Error(`Bundled ECharts is missing at ${path}. Reinstall the plugin release.`);
  }
  sourceCache = await plugin.app.vault.adapter.read(path);
  return sourceCache;
}

/**
 * Load the bundled ECharts once per window and return it.
 * The global `window.ECharts` is restored afterwards so other plugins keep their own copy.
 */
export function ensureECharts(plugin: Plugin): Promise<any> {
  const win = window as any;
  if (win[GLOBAL_KEY]) return Promise.resolve(win[GLOBAL_KEY]);
  if (!loading) {
    loading = (async () => {
      const src = await readEChartsSource(plugin);
      const hadPrev = Object.prototype.hasOwnProperty.call(win, "echarts");
      const prev = win.echarts;
      const script = document.createElement("script");
      script.textContent = `${src}\n//# sourceURL=readout/${ECHARTS_FILE}`;
      document.head.appendChild(script);
      const loaded = win.echarts;
      script.remove();
      if (hadPrev) win.echarts = prev;
      else delete win.echarts;
      if (!loaded?.init || loaded === prev) {
        throw new Error("Bundled ECharts did not initialize.");
      }
      win[GLOBAL_KEY] = loaded;
      return loaded;
    })().catch((err) => {
      loading = null;
      throw err;
    });
  }
  return loading;
}
