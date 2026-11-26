declare const __READOUT_BUILD__: string | undefined;

/** Git commit (plus `-dirty`) injected at build time; `dev` when running from source. */
export const BUILD_ID: string = typeof __READOUT_BUILD__ === "string" ? __READOUT_BUILD__ : "dev";

/** Plotly release bundled with the plugin as `plotly.min.js`. Keep in sync with package.json. */
export const PLOTLY_VERSION = "2.35.2";

/** Used only by HTML exports when Plotly embedding is turned off. */
export const PLOTLY_CDN_URL = `https://cdn.jsdelivr.net/npm/plotly.js-dist-min@${PLOTLY_VERSION}/plotly.min.js`;

export const ECHARTS_VERSION = "6.0.0";
export const ECHARTS_CDN_URL = `https://cdn.jsdelivr.net/npm/echarts@${ECHARTS_VERSION}/dist/echarts.min.js`;
