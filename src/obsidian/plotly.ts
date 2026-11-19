import type { Plugin } from "obsidian";
import { PLOTLY_VERSION } from "../core/build-info";

/** Shipped next to main.js by the build; never fetched from the network. */
export const PLOTLY_FILE = "plotly.min.js";

const GLOBAL_KEY = `__readoutPlotly_${PLOTLY_VERSION.replace(/\./g, "_")}`;

let sourceCache: string | null = null;
let loading: Promise<any> | null = null;

/** Vault-relative path of the bundled Plotly file. */
export function plotlyPath(plugin: Plugin): string {
  return `${plugin.manifest.dir}/${PLOTLY_FILE}`;
}

export async function readPlotlySource(plugin: Plugin): Promise<string> {
  if (sourceCache) return sourceCache;
  const path = plotlyPath(plugin);
  if (!(await plugin.app.vault.adapter.exists(path))) {
    throw new Error(`Bundled Plotly is missing at ${path}. Reinstall the plugin release.`);
  }
  sourceCache = await plugin.app.vault.adapter.read(path);
  return sourceCache;
}

/**
 * Load the bundled Plotly once per window and return it.
 * The global `window.Plotly` is restored afterwards so other plugins keep their own copy.
 */
export function ensurePlotly(plugin: Plugin): Promise<any> {
  const win = window as any;
  if (win[GLOBAL_KEY]) return Promise.resolve(win[GLOBAL_KEY]);
  if (!loading) {
    loading = (async () => {
      const src = await readPlotlySource(plugin);
      const hadPrev = Object.prototype.hasOwnProperty.call(win, "Plotly");
      const prev = win.Plotly;
      const script = document.createElement("script");
      script.textContent = `${src}\n//# sourceURL=readout/${PLOTLY_FILE}`;
      document.head.appendChild(script);
      const loaded = win.Plotly;
      script.remove();
      if (hadPrev) win.Plotly = prev;
      else delete win.Plotly;
      if (!loaded?.newPlot || loaded === prev) {
        throw new Error("Bundled Plotly did not initialize.");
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
