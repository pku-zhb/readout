import { ChartRegistry } from "./registries";
import type { ChartSpec, CompiledPlotlySpec, FieldSpec, RenderContext } from "./types";

const FMT_TYPE = `"prefix{:.Nf}suffix"`;
const FMT_DESC = "Number format: `{:.Nf}` with optional literal prefix/suffix, e.g. `\"${:.0f}\"`, `\"{:.1f}%\"`.";
const RANGE_TYPE = "[min, max]";

const CHART_COMMON: FieldSpec[] = [
  { key: "title", kind: "string", type: "string", desc: "Optional header label above the chart." },
  {
    key: "unit",
    kind: "string",
    type: "string",
    desc: "Optional short unit note (e.g. `%`, `$B`, `EB`), right-aligned in the header; omit if already clear from title or axis labels.",
  },
  {
    key: "height",
    kind: "number",
    type: "px",
    desc: "Plot height override. Default fills available slot height; minimum 180.",
  },
  {
    key: "notes",
    kind: "list",
    type: "{ x, y?, text, ax?, ay?, color? }[]",
    desc: "Optional in-chart callout annotations anchored to data coordinates.",
  },
];

const SERIES_BAR_TYPE = "{ name, y: number[], color?, text?: string[] }[]";
const LINE_DASH = "solid | dot | dash | dashdot";

function cjkWidth(s: string): number {
  let w = 0;
  for (const ch of String(s || "")) {
    w += ch.charCodeAt(0) > 127 ? 1.0 : 0.55;
  }
  return w;
}

function buildBasePlotly(
  traces: any[],
  layoutOverrides: Record<string, any>,
  ctx: RenderContext,
  title?: string,
  unit?: string,
  heightOverride?: number,
  notes?: any[]
): CompiledPlotlySpec {
  const pal = ctx.theme.chartPalette;
  const tok = ctx.theme.tokens;
  const headerDeduct = title || unit ? 28 : 0;
  const takeawayDeduct = ctx.hasTakeaway ? 52 : 0;
  const siblingDeduct = ctx.siblingHeightEstPx || 0;
  const visualCount = Math.max(1, ctx.visualItemCount || 1);
  const perVisualBudget = Math.floor((ctx.slotDim.heightPx - takeawayDeduct - siblingDeduct) / visualCount);
  const computedHeight = Math.max(
    180,
    heightOverride ? Number(heightOverride) : perVisualBudget - headerDeduct
  );

  const extraAnnotations: any[] = [];
  if (Array.isArray(notes) && notes.length > 0) {
    notes.forEach((n, idx) => {
      if (!n || n.text === undefined) return;
      let yVal = n.y;
      if (yVal === undefined && n.x !== undefined) {
        for (const tr of traces) {
          if (Array.isArray(tr.x) && Array.isArray(tr.y)) {
            const pos = tr.x.findIndex((xv: any) => String(xv) === String(n.x));
            if (pos >= 0 && tr.y[pos] !== null && tr.y[pos] !== undefined) {
              yVal = Number(tr.y[pos]);
              break;
            }
          }
        }
      }
      if (yVal === undefined) return;
      extraAnnotations.push({
        x: n.x,
        y: Number(yVal),
        text: String(n.text),
        showarrow: true,
        arrowhead: 2,
        arrowsize: 0.8,
        arrowwidth: 1.2,
        arrowcolor: n.color || pal.axisColor,
        ax: n.ax !== undefined ? Number(n.ax) : idx % 2 === 0 ? 0 : 28,
        ay: n.ay !== undefined ? Number(n.ay) : -32 - (idx % 2) * 14,
        bgcolor: pal.badgeBg,
        bordercolor: n.color || pal.gridColor,
        borderwidth: 1,
        borderpad: 3,
        font: { size: 10.5, color: n.color || pal.textColor },
      });
    });
  }
  if (extraAnnotations.length > 0) {
    layoutOverrides = {
      ...layoutOverrides,
      annotations: [...(layoutOverrides.annotations || []), ...extraAnnotations],
    };
  }

  const legendNames: string[] = [];
  let hasOutsideLabels = Boolean(layoutOverrides.annotations?.length);
  for (const tr of traces) {
    if (tr.showlegend !== false && tr.name) legendNames.push(String(tr.name));
    if (tr.type === "bar" || tr.type === "waterfall") {
      tr.constraintext ??= "none";
      tr.textangle ??= 0;
      if (tr.textposition === "inside") tr.insidetextanchor ??= "middle";
      if (tr.textposition === "outside") {
        tr.cliponaxis ??= false;
        hasOutsideLabels = true;
      }
    } else if (tr.type === "scatter" && String(tr.mode || "").includes("text")) {
      tr.cliponaxis ??= false;
      hasOutsideLabels = true;
    }
  }

  const showLegend = layoutOverrides.showlegend ?? legendNames.length > 1;
  let estRows = 0;
  if (showLegend && legendNames.length > 0) {
    const estPx = legendNames.reduce((acc, nm) => acc + 44 + 12 * cjkWidth(nm), 0);
    const usableW = Math.max(260, ctx.slotDim.widthPx - 30);
    estRows = Math.max(1, Math.ceil(estPx / usableW));
  }

  let defaultTop = 18;
  if (estRows === 1) defaultTop = hasOutsideLabels ? 46 : 40;
  else if (estRows >= 2) defaultTop = 38 + 22 * estRows + (hasOutsideLabels ? 6 : 0);

  const uX = layoutOverrides.xaxis || {};
  const uY = layoutOverrides.yaxis || {};
  const uLeg = layoutOverrides.legend || {};
  const uMar = layoutOverrides.margin || {};

  const layout: Record<string, any> = {
    ...layoutOverrides,
    paper_bgcolor: "rgba(0,0,0,0)",
    plot_bgcolor: pal.plotBg,
    colorway: pal.colorway,
    showlegend: showLegend,
    autosize: true,
    font: {
      family: tok.fontSans,
      size: 11.5,
      color: pal.textColor,
    },
    hoverlabel: {
      bgcolor: pal.hoverBg,
      font: { color: pal.hoverText, size: 12 },
    },
    xaxis: {
      type: "category",
      tickangle: 0,
      automargin: true,
      showgrid: false,
      linecolor: pal.axisColor,
      linewidth: 1,
      tickfont: { size: 11, color: pal.textColor },
      ...uX,
    },
    yaxis: {
      automargin: true,
      gridcolor: pal.gridColor,
      zeroline: true,
      zerolinecolor: pal.axisColor,
      zerolinewidth: 1,
      tickfont: { size: 11, color: pal.mutedText },
      ...uY,
    },
    legend: {
      orientation: "h",
      x: 0,
      xanchor: "left",
      y: 1.03,
      yanchor: "bottom",
      font: { size: 11, color: pal.textColor },
      ...uLeg,
    },
    margin: {
      t: Math.max(defaultTop, Number(uMar.t || 0)),
      b: 32,
      l: 42,
      r: 18,
      ...Object.fromEntries(Object.entries(uMar).filter(([k]) => k !== "t")),
    },
  };

  if (layout.legend.orientation === "h" && Number(layout.legend.y ?? 1.02) >= 0.95) {
    layout.legend.yanchor = "bottom";
  }

  if (layout.yaxis2) {
    layout.yaxis2 = {
      automargin: true,
      showgrid: false,
      zeroline: false,
      tickfont: { size: 11, color: pal.mutedText },
      ...layout.yaxis2,
    };
    if (!("r" in uMar)) layout.margin.r = Math.max(layout.margin.r, 46);
  }

  return {
    title,
    unit,
    heightPx: computedHeight,
    data: traces,
    layout,
    config: { responsive: true, displayModeBar: false, typesetMath: false },
  };
}

function fmtNum(val: number, fmt?: string): string {
  if (!fmt) return Number.isInteger(val) ? String(val) : val.toFixed(1).replace(/\.0$/, "");
  const m = /^([^0-9{]*)\{:?\.?(\d+)?f?\}(.*)$/.exec(fmt);
  if (m) {
    const [, pre, dec, suf] = m;
    const digits = dec !== undefined ? Number(dec) : 1;
    return `${pre}${val.toFixed(digits)}${suf}`;
  }
  return `${fmt}${val}`;
}

export const BUILTIN_CHARTS: ChartSpec[] = [
  {
    id: "waterfall",
    summary: "Waterfall bridge (`start` / `delta` / `total`) with optional horizontal reference line.",
    fields: [
      ...CHART_COMMON,
      {
        key: "items",
        kind: "list",
        required: true,
        type: "[label, start | delta | total, value?, text?][]",
        desc: "`start` sets the running level, `delta` adds to it, `total` prints the running level (value omitted). `text` overrides the bar label.",
      },
      { key: "ceiling", kind: "map", type: "{ y, label?, color? }", desc: "Dashed horizontal reference line (cap or floor)." },
      { key: "suffix", kind: "string", type: "string", desc: "Suffix appended to auto bar labels, e.g. `\" EB\"`." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range. Default `[0, 1.22 × peak]`." },
    ],
    example: `title: 2025A → 2027E 需求增量拆解桥\nunit: 单位：EB\nceiling: { y: 52.1, label: "27E 物理有效供给上限 52.1 EB" }\nitems:\n  - [2025A 基数, start, 39.3]\n  - [非 DC 萎缩, delta, -2.4]\n  - [服务器扩容, delta, 29.5]\n  - [2027E 总需求, total]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const items: any[] = data?.items || [];
      const cats: string[] = [];
      const measures: string[] = [];
      const ys: number[] = [];
      const texts: string[] = [];

      let running = 0;
      const peaks: number[] = [];
      const suffix = String(data?.suffix || "");

      for (const it of items) {
        const [rawCat, rawKind, rawVal, customText] = Array.isArray(it)
          ? it
          : [it?.label ?? it?.x, it?.kind ?? it?.measure ?? "delta", it?.value ?? it?.y ?? 0, it?.text];
        const kind = String(rawKind || "delta").toLowerCase();
        const measure = kind === "start" || kind === "absolute" ? "absolute" : kind === "total" ? "total" : "relative";
        const val = Number(rawVal || 0);
        cats.push(String(rawCat ?? ""));
        measures.push(measure);

        if (measure === "absolute") {
          running = val;
          ys.push(val);
          peaks.push(running);
          texts.push(customText ?? `${fmtNum(val)}${suffix}`);
        } else if (measure === "relative") {
          const prev = running;
          running += val;
          ys.push(val);
          peaks.push(Math.max(prev, running));
          const sign = val >= 0 ? "+" : "";
          texts.push(customText ?? `${sign}${fmtNum(val)}${suffix}`);
        } else {
          ys.push(0);
          peaks.push(running);
          texts.push(customText ?? `${fmtNum(running)}${suffix}`);
        }
      }

      const ref = data?.ceiling || data?.refLine;
      const maxPeak = Math.max(...peaks, ref ? Number(ref.y) : 0, 1);
      const yRange = data?.yRange || [0, Number((maxPeak * 1.26).toFixed(2))];

      const trace = {
        type: "waterfall",
        x: cats,
        measure: measures,
        y: ys,
        text: texts,
        textposition: "outside",
        textfont: { size: 11.5, color: pal.textColor },
        connector: { line: { color: pal.axisColor, width: 1, dash: "dot" } },
        totals: { marker: { color: tok.primary } },
        increasing: { marker: { color: tok.secondary } },
        decreasing: { marker: { color: tok.pos } },
        hovertemplate: "%{x}: %{text}<extra></extra>",
        showlegend: false,
      };

      const shapes: any[] = [];
      const annotations: any[] = [];
      if (ref && ref.y !== undefined) {
        const ry = Number(ref.y);
        const rc = ref.color || tok.neg;
        shapes.push({
          type: "line",
          xref: "paper",
          x0: 0,
          x1: 1,
          yref: "y",
          y0: ry,
          y1: ry,
          line: { color: rc, width: 2, dash: "dash" },
        });
        if (ref.label) {
          const leftNear = peaks.slice(0, Math.max(1, Math.ceil(peaks.length / 2))).some((p) => Math.abs(p - ry) < maxPeak * 0.14);
          const rightNear = peaks.slice(Math.floor(peaks.length / 2)).some((p) => Math.abs(p - ry) < maxPeak * 0.14);
          const placeRight = leftNear && !rightNear;
          annotations.push({
            xref: "paper",
            x: placeRight ? 0.99 : 0.01,
            xanchor: placeRight ? "right" : "left",
            yref: "y",
            y: ry,
            yanchor: "bottom",
            yshift: leftNear && rightNear ? 18 : 6,
            text: `<b>${ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            borderpad: 2,
            font: { size: 10.5, color: rc },
          });
        }
      }

      return buildBasePlotly(
        [trace],
        { yaxis: { range: yRange }, shapes, annotations },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "stacked-combo",
    summary: "Stacked vertical columns with optional total labels and overlay line.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Category axis labels." },
      {
        key: "bars",
        kind: "list",
        required: true,
        type: SERIES_BAR_TYPE,
        desc: "Stacked series, bottom to top. Segments under 7.5% of the axis span hide their label.",
      },
      {
        key: "line",
        kind: "map",
        type: `{ name, y: number[], color?, dash?: ${LINE_DASH}, labels?: string[] }`,
        desc: "Overlay line on the same axis; `labels` adds pill callouts per point (empty string skips).",
      },
      { key: "showTotals", kind: "boolean", type: "boolean", desc: "Stack total labels above columns. Default `true`." },
      { key: "barFmt", kind: "string", type: FMT_TYPE, desc: `Segment label format. ${FMT_DESC}` },
      { key: "totalFmt", kind: "string", type: FMT_TYPE, desc: "Stack total label format." },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix, e.g. `$`." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range. Default `[0, 1.18 × max]`." },
    ],
    example: `title: 全球需求拆分 vs 物理供给\nunit: 单位：EB\nx: [2025A, 2026E, 2027E]\nbars:\n  - name: 非数据中心\n    y: [23.0, 21.3, 20.6]\n  - name: 服务器\n    y: [16.3, 25.9, 45.8]\nline:\n  name: 有效供给\n  y: [39.0, 43.3, 52.1]`,
    compile(data, ctx) {
      const pal = ctx.theme.chartPalette;
      const tok = ctx.theme.tokens;
      const x: string[] = data?.x || [];
      const bars: any[] = data?.bars || [];
      const line = data?.line;

      const totals = x.map((_xi, i) => bars.reduce((s, b) => s + Number(b.y?.[i] || 0), 0));
      const maxVal = Math.max(...totals, ...(line?.y || [0]), 1);
      const yRange = data?.yRange || [0, Number((maxVal * 1.18).toFixed(2))];
      const span = yRange[1] - yRange[0];

      const barColors = [pal.paleBar, tok.secondary, tok.sky, tok.pos, tok.warn];
      const traces: any[] = bars.map((b, idx) => {
        const col = b.color || barColors[idx % barColors.length];
        const ys = (b.y || []).map(Number);
        const texts = ys.map((v: number, i: number) => {
          if (v / span < 0.075) return "";
          return b.text?.[i] ?? fmtNum(v, data?.barFmt);
        });
        const isPale = idx === 0 && !b.color && !ctx.theme.isDark;
        return {
          name: b.name,
          type: "bar",
          x,
          y: ys,
          marker: { color: col },
          text: texts,
          textposition: "inside",
          textfont: { size: 11, color: isPale ? tok.ink : "#FFFFFF" },
          hovertemplate: `%{x}<br>${b.name}: %{y:,.1f}<extra></extra>`,
        };
      });

      const annotations: any[] = [];
      if (data?.showTotals !== false) {
        x.forEach((xi, i) => {
          annotations.push({
            x: xi,
            y: totals[i],
            text: `<b>${fmtNum(totals[i], data?.totalFmt)}</b>`,
            showarrow: false,
            yshift: 11,
            font: { size: 11, color: pal.textColor },
          });
        });
      }

      if (line && Array.isArray(line.y)) {
        const lc = line.color || tok.neg;
        const lys = line.y.map(Number);
        traces.push({
          name: line.name,
          type: "scatter",
          mode: "lines+markers",
          x,
          y: lys,
          line: { color: lc, width: 2.8, dash: line.dash || "solid" },
          marker: { size: 8, color: lc, line: { color: pal.plotBg, width: 2 } },
          hovertemplate: `%{x}<br>${line.name}: %{y:,.1f}<extra></extra>`,
        });
        const labels: string[] = line.labels || [];
        labels.forEach((lbl, i) => {
          if (!lbl) return;
          const below = lys[i] < totals[i] - 0.04 * span;
          const yshift = below ? -16 : Math.abs(lys[i] - totals[i]) < 0.08 * span ? 25 : 14;
          annotations.push({
            x: x[i],
            y: lys[i],
            text: `<b>${lbl}</b>`,
            showarrow: false,
            yshift,
            bgcolor: pal.badgeBg,
            borderpad: 2,
            font: { size: 10.5, color: lc },
          });
        });
      }

      return buildBasePlotly(
        traces,
        { barmode: "stack", yaxis: { range: yRange, tickprefix: data?.tickprefix || "" }, annotations },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "dual-axis",
    summary: "Grouped column chart (left axis, lower band) paired with a secondary line (right axis, upper band).",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Category axis labels." },
      { key: "bars", kind: "list", required: true, type: SERIES_BAR_TYPE, desc: "Grouped series on the left axis, labels outside bars." },
      {
        key: "line",
        kind: "map",
        type: `{ name, y: number[], color?, dash?: ${LINE_DASH}, suffix?, text?: string[] }`,
        desc: "Right-axis line positioned in the upper band to stay clear of bar labels. `suffix` defaults to `%`.",
      },
      { key: "barFmt", kind: "string", type: FMT_TYPE, desc: `Bar label format. ${FMT_DESC}` },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Left axis range override." },
      { key: "y2Range", kind: "list", type: RANGE_TYPE, desc: "Right axis range override." },
    ],
    example: `x: [Q1, Q2, Q3]\nbars:\n  - { name: Series A, y: [20, 30, 45] }\nline:\n  name: Ratio\n  y: [18, 22, 27]\n  suffix: "%"`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = Array.isArray(data?.x) ? data.x : [];
      const bars: any[] = Array.isArray(data?.bars) ? data.bars : [];
      const line = data?.line;

      const allBars = bars.flatMap((b) => (b.y || []).map(Number));
      const maxBar = Math.max(1, ...allBars);
      const minBar = Math.min(0, ...allBars);
      const hasLine = Boolean(line && Array.isArray(line.y) && line.y.length > 0);
      // Lower-band placement for bars when a secondary line is present so line & bars cannot collide.
      const yRange =
        data?.yRange || [
          minBar < 0 ? Number((minBar * 1.18).toFixed(2)) : 0,
          Number((maxBar * (hasLine ? 1.95 : 1.22)).toFixed(2)),
        ];
      const cols = [tok.secondary, tok.pos, tok.primary];

      const traces: any[] = bars.map((b, idx) => {
        const col = b.color || cols[idx % cols.length];
        const ys = (b.y || []).map(Number);
        return {
          name: b.name,
          type: "bar",
          x,
          y: ys,
          marker: { color: col },
          text: b.text || ys.map((v: number) => fmtNum(v, data?.barFmt)),
          textposition: "outside",
          textfont: { size: 10.5, color: pal.textColor },
          hovertemplate: `%{x}<br>${b.name}: %{y}<extra></extra>`,
        };
      });

      const layout: Record<string, any> = { barmode: "group", yaxis: { range: yRange } };
      if (hasLine) {
        const lc = line.color || tok.neg;
        const lys = line.y.map(Number);
        const suf = line.suffix ?? "%";
        const minL = Math.min(...lys);
        const maxL = Math.max(...lys);
        const spanL = Math.max(maxL - minL, Math.abs(maxL) * 0.25, 1);
        // Upper-band placement: push line bottom well above the bar band (bars occupy ~0..51% height).
        const autoY2: [number, number] = [
          Number((minL - spanL * 1.7).toFixed(2)),
          Number((maxL + spanL * 0.45).toFixed(2)),
        ];
        layout.yaxis2 = {
          overlaying: "y",
          side: "right",
          range: data?.y2Range || autoY2,
          ticksuffix: suf,
        };
        traces.push({
          name: line.name,
          type: "scatter",
          mode: "lines+markers+text",
          yaxis: "y2",
          x,
          y: lys,
          line: { color: lc, width: 2.4, dash: line.dash || "dot" },
          marker: { size: 7, color: lc, line: { color: pal.plotBg, width: 1.5 } },
          text: line.text || lys.map((v: number) => `${v}${suf}`),
          textposition: "top center",
          textfont: { size: 10.5, color: lc },
          hovertemplate: `%{x}<br>${line.name}: %{y}${suf}<extra></extra>`,
        });
      }

      return buildBasePlotly(traces, layout, ctx, data?.title, data?.unit, data?.height, data?.notes);
    },
  },
  {
    id: "football-field",
    summary: "Floating horizontal range bars with optional point markers and vertical reference line.",
    fields: [
      ...CHART_COMMON,
      {
        key: "rows",
        kind: "list",
        required: true,
        type: "{ label, low, high, actual?, spot? }[]",
        desc: "One range per row, top to bottom. `actual` draws a circle marker, `spot` a diamond.",
      },
      { key: "ref", kind: "map", type: "{ x, label? }", desc: "Vertical reference line, e.g. current price." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Range end label format. Default \`"\${:.1f}"\`. ${FMT_DESC}` },
      { key: "xRange", kind: "list", type: RANGE_TYPE, desc: "X-axis range." },
      { key: "rangeName", kind: "string", type: "string", desc: "Legend name of the range bars." },
      { key: "actualName", kind: "string", type: "string", desc: "Legend name of `actual` markers." },
      { key: "spotName", kind: "string", type: "string", desc: "Legend name of `spot` markers." },
    ],
    example: `title: 估值区间足球场对照\nunit: USD / Share\nref: { x: 150, label: "现价 $150" }\nvalFmt: "\${:.0f}"\nrows:\n  - { label: "DCF (WACC 8.5–9.5%)", low: 165, high: 215, actual: 190 }\n  - { label: "27E EV/EBITDA Comps", low: 140, high: 185, actual: 162 }`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const rev = [...(data?.rows || [])].reverse();
      const fmt = data?.valFmt || "${:.1f}";

      const labels = rev.map((r) => String(r.label ?? r[0] ?? ""));
      const lows = rev.map((r) => Number(r.low ?? r[1] ?? 0));
      const highs = rev.map((r) => Number(r.high ?? r[2] ?? 0));
      const spans = highs.map((h, i) => h - lows[i]);

      const allX = [...lows, ...highs];
      rev.forEach((r) => {
        if (r.actual !== undefined) allX.push(Number(r.actual));
        if (r.spot !== undefined) allX.push(Number(r.spot));
      });
      if (data?.ref?.x !== undefined) allX.push(Number(data.ref.x));

      const maxX = Math.max(...allX, 1);
      const minX = Math.min(0, ...allX);
      const pad = (maxX - minX) * 0.17;
      const xRange = data?.xRange || [Number(Math.max(0, minX - pad * 0.2).toFixed(2)), Number((maxX + pad).toFixed(2))];

      const traces: any[] = [
        {
          name: data?.rangeName || "Range",
          type: "bar",
          orientation: "h",
          y: labels,
          base: lows,
          x: spans,
          marker: {
            color: ctx.theme.isDark ? "rgba(96,165,250,0.22)" : "rgba(30,64,175,0.16)",
            line: { color: tok.secondary, width: 1.5 },
          },
          hovertemplate: "%{y}<extra></extra>",
        },
      ];

      const annotations: any[] = [];
      rev.forEach((r, i) => {
        annotations.push({
          x: lows[i],
          y: labels[i],
          xanchor: "right",
          xshift: -5,
          text: fmtNum(lows[i], fmt),
          showarrow: false,
          font: { size: 10.5, color: pal.mutedText },
        });
        annotations.push({
          x: highs[i],
          y: labels[i],
          xanchor: "left",
          xshift: 5,
          text: `<b>${fmtNum(highs[i], fmt)}</b>`,
          showarrow: false,
          font: { size: 10.5, color: pal.textColor },
        });
      });

      const act = rev.filter((r) => r.actual !== undefined);
      if (act.length) {
        traces.push({
          name: data?.actualName || "Actual",
          type: "scatter",
          mode: "markers",
          y: act.map((r) => r.label),
          x: act.map((r) => Number(r.actual)),
          marker: { size: 10, symbol: "circle", color: tok.pos, line: { color: pal.plotBg, width: 1.5 } },
        });
      }

      const spt = rev.filter((r) => r.spot !== undefined);
      if (spt.length) {
        traces.push({
          name: data?.spotName || "Spot",
          type: "scatter",
          mode: "markers",
          y: spt.map((r) => r.label),
          x: spt.map((r) => Number(r.spot)),
          marker: { size: 10, symbol: "diamond", color: tok.neg, line: { color: pal.plotBg, width: 1.5 } },
        });
      }

      const shapes: any[] = [];
      if (data?.ref?.x !== undefined) {
        const rx = Number(data.ref.x);
        shapes.push({
          type: "line",
          xref: "x",
          x0: rx,
          x1: rx,
          yref: "paper",
          y0: 0,
          y1: 1,
          line: { color: tok.primary, width: 1.5, dash: "dash" },
        });
        if (data.ref.label) {
          annotations.push({
            xref: "x",
            x: rx,
            xanchor: "left",
            xshift: 5,
            yref: "paper",
            y: 1,
            yanchor: "top",
            text: `<b>${data.ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: pal.textColor },
          });
        }
      }

      return buildBasePlotly(
        traces,
        {
          xaxis: { type: "linear", range: xRange, showgrid: true, gridcolor: pal.gridColor },
          yaxis: { type: "category", showgrid: false, zeroline: false },
          annotations,
          shapes,
          margin: { l: 108, r: 24 },
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "scenario-fan",
    summary: "Historical line branching into high / base / low forecast paths with shaded corridor.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Period labels." },
      { key: "hist", kind: "list", required: true, type: "(number | null)[]", desc: "Actuals; `null` after the last actual." },
      { key: "bull", kind: "list", required: true, type: "(number | null)[]", desc: "Upper path; start at the last actual point." },
      { key: "base", kind: "list", required: true, type: "(number | null)[]", desc: "Base path; start at the last actual point." },
      { key: "bear", kind: "list", required: true, type: "(number | null)[]", desc: "Lower path; the upper–lower corridor is shaded." },
      { key: "extra", kind: "map", type: `{ name, y: (number | null)[], color?, dash?: ${LINE_DASH} }`, desc: "Optional comparison series." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Point and endpoint label format. Default \`"\${:.1f}"\`. ${FMT_DESC}` },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix. Default `$`; set `\"\"` for none." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range." },
      { key: "histName", kind: "string", type: "string", desc: "Legend name. Default `History`." },
      { key: "bullName", kind: "string", type: "string", desc: "Legend name. Default `Bull`." },
      { key: "baseName", kind: "string", type: "string", desc: "Legend name. Default `Base`." },
      { key: "bearName", kind: "string", type: "string", desc: "Legend name. Default `Bear`." },
    ],
    example: `x: [24A, 25A, 26E, 27E]\nhist: [2.8, 4.0, null, null]\nbull: [null, 4.0, 6.0, 7.5]\nbase: [null, 4.0, 5.0, 5.5]\nbear: [null, 4.0, 3.8, 3.2]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const hist = data?.hist || [];
      const bull = data?.bull || [];
      const base = data?.base || [];
      const bear = data?.bear || [];
      const fmt = data?.valFmt || "${:.1f}";
      const bullLbl = data?.bullName || "Bull";
      const baseLbl = data?.baseName || "Base";
      const bearLbl = data?.bearName || "Bear";
      const histLbl = data?.histName || "History";

      const nums = [...hist, ...bull, ...base, ...bear, ...(data?.extra?.y || [])].filter(
        (v) => v !== null && v !== undefined
      ) as number[];
      const maxY = Math.max(...nums, 1);
      const yRange = data?.yRange || [0, Number((maxY * 1.18).toFixed(2))];

      const traces: any[] = [
        {
          name: bullLbl,
          type: "scatter",
          mode: "lines+markers",
          x,
          y: bull,
          line: { color: tok.pos, width: 2.2, dash: "dash" },
          marker: { size: 6, color: tok.pos },
        },
        {
          name: bearLbl,
          type: "scatter",
          mode: "lines+markers",
          x,
          y: bear,
          fill: "tonexty",
          fillcolor: ctx.theme.isDark ? "rgba(96,165,250,0.12)" : "rgba(30,64,175,0.08)",
          line: { color: tok.neg, width: 2.2, dash: "dash" },
          marker: { size: 6, color: tok.neg },
        },
        {
          name: baseLbl,
          type: "scatter",
          mode: "lines+markers",
          x,
          y: base,
          line: { color: tok.secondary, width: 2.8 },
          marker: { size: 7.5, color: tok.secondary },
        },
        {
          name: histLbl,
          type: "scatter",
          mode: "lines+markers+text",
          x,
          y: hist,
          line: { color: tok.primary, width: 3.2 },
          marker: { size: 8.5, color: tok.primary, line: { color: pal.plotBg, width: 1.5 } },
          text: hist.map((v: any) => (v !== null && v !== undefined ? fmtNum(Number(v), fmt) : "")),
          textposition: "top center",
          textfont: { size: 10.5, color: pal.textColor },
        },
      ];

      if (data?.extra && Array.isArray(data.extra.y)) {
        const ec = data.extra.color || tok.warn;
        traces.push({
          name: data.extra.name || "Comparison",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: data.extra.y,
          line: { color: ec, width: 2.4, dash: data.extra.dash || "dot" },
          marker: { size: 7, color: ec },
        });
      }

      const annotations: any[] = [];
      const lastX = x[x.length - 1];
      for (const [lbl, arr, col] of [
        [bullLbl, bull, tok.pos],
        [baseLbl, base, tok.secondary],
        [bearLbl, bear, tok.neg],
      ] as const) {
        const lastV = arr[arr.length - 1];
        if (lastV !== null && lastV !== undefined) {
          annotations.push({
            x: lastX,
            y: Number(lastV),
            xanchor: "left",
            xshift: 8,
            text: `<b>${lbl} ${fmtNum(Number(lastV), fmt)}</b>`,
            showarrow: false,
            font: { size: 10.5, color: col },
          });
        }
      }

      return buildBasePlotly(
        traces,
        { yaxis: { range: yRange, tickprefix: data?.tickprefix ?? "$" }, annotations, margin: { r: 96 } },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "hbar",
    summary: "Ordered horizontal bar chart for peer rankings, cost curves, or segment comparisons.",
    fields: [
      ...CHART_COMMON,
      { key: "items", kind: "list", required: true, type: "[label, value, tone?][]", desc: "Bars top to bottom. `tone`: `em | pos | neg | warn`; others render pale." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Bar label format. ${FMT_DESC}` },
      { key: "xRange", kind: "list", type: RANGE_TYPE, desc: "X-axis range override." },
      { key: "ref", kind: "map", type: "{ x, label?, color? }", desc: "Dashed vertical reference line (e.g. peer median)." },
    ],
    example: `title: 云厂商 AI Capex 对比\nunit: USD Billions\nitems:\n  - [Amazon, 105, em]\n  - [Microsoft, 88]\n  - [Google, 75]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const rev = [...(data?.items || [])].reverse();
      const labels = rev.map((it) => String(Array.isArray(it) ? it[0] : it.label));
      const vals = rev.map((it) => Number(Array.isArray(it) ? it[1] : it.value));
      const colors = rev.map((it) => {
        const t = String((Array.isArray(it) ? it[2] : it.tone) || "").toLowerCase();
        if (t === "pos") return tok.pos;
        if (t === "neg") return tok.neg;
        if (t === "warn") return tok.warn;
        if (t === "em") return tok.secondary;
        return pal.paleBar;
      });
      const maxV = Math.max(0, ...vals, data?.ref?.x !== undefined ? Number(data.ref.x) : 0);
      const minV = Math.min(0, ...vals, data?.ref?.x !== undefined ? Number(data.ref.x) : 0);
      const span = Math.max(1, maxV - minV);
      const xRange =
        data?.xRange || [
          minV < 0 ? Number((minV - span * 0.2).toFixed(2)) : 0,
          maxV > 0 ? Number((maxV + span * 0.2).toFixed(2)) : 0,
        ];
      const maxLblW = Math.max(4, ...labels.map((l) => cjkWidth(l.split(/<br\s*\/?>/i).sort((a, b) => b.length - a.length)[0])));
      const leftMargin = Math.min(200, Math.max(88, Math.round(maxLblW * 12 + 18)));
      const fmt = data?.valFmt;
      const trace = {
        type: "bar",
        orientation: "h",
        y: labels,
        x: vals,
        marker: { color: colors },
        text: vals.map((v) => fmtNum(v, fmt)),
        textposition: "outside",
        textfont: { size: 11, color: pal.textColor },
        showlegend: false,
      };
      const shapes: any[] = [];
      const annotations: any[] = [];
      if (data?.ref?.x !== undefined) {
        const rx = Number(data.ref.x);
        const rc = data.ref.color || tok.primary;
        shapes.push({
          type: "line",
          xref: "x",
          x0: rx,
          x1: rx,
          yref: "paper",
          y0: 0,
          y1: 1,
          line: { color: rc, width: 1.5, dash: "dash" },
        });
        if (data.ref.label) {
          annotations.push({
            xref: "x",
            x: rx,
            xanchor: "left",
            xshift: 5,
            yref: "paper",
            y: 1,
            yanchor: "top",
            text: `<b>${data.ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: rc },
          });
        }
      }
      return buildBasePlotly(
        [trace],
        {
          xaxis: { type: "linear", range: xRange, showgrid: true, gridcolor: pal.gridColor },
          yaxis: { type: "category", showgrid: false, zeroline: false },
          shapes,
          annotations,
          margin: { l: leftMargin, r: 38 },
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "bar",
    summary: "Grouped or single-series vertical column chart for period or peer comparisons with optional reference line.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Category axis labels." },
      { key: "series", kind: "list", required: true, type: SERIES_BAR_TYPE, desc: "One or more bar series." },
      { key: "barmode", kind: "string", type: "group | stack", desc: "Bar arrangement. Default `group`." },
      { key: "barFmt", kind: "string", type: FMT_TYPE, desc: `Bar label format. ${FMT_DESC}` },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix, e.g. `$`." },
      { key: "ticksuffix", kind: "string", type: "string", desc: "Y-axis tick suffix, e.g. `%`." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range override." },
      { key: "ref", kind: "map", type: "{ y, label?, color? }", desc: "Dashed horizontal reference line." },
    ],
    example: `title: 季度营收同比对比\nunit: USD Billions\nx: [25Q1, 25Q2, 25Q3, 25Q4]\nseries:\n  - { name: 实际营收, y: [18.2, 21.4, 24.8, 28.1] }\n  - { name: 市场一致预期, y: [17.8, 20.5, 23.1, 26.4] }`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const series: any[] = data?.series || [];
      const barmode = data?.barmode === "stack" ? "stack" : "group";
      const allY = series.flatMap((s) => (s.y || []).map(Number));
      const stackedMax =
        barmode === "stack"
          ? x.map((_, i) => series.reduce((acc, s) => acc + Math.max(0, Number(s.y?.[i] || 0)), 0))
          : allY;
      const refY = data?.ref?.y !== undefined ? Number(data.ref.y) : undefined;
      const maxY = Math.max(0, ...stackedMax, refY ?? 0);
      const minY = Math.min(0, ...allY, refY ?? 0);
      const span = Math.max(1, maxY - minY);
      const yRange =
        data?.yRange || [
          minY < 0 ? Number((minY - span * 0.18).toFixed(2)) : 0,
          maxY > 0 ? Number((maxY + span * 0.2).toFixed(2)) : 0,
        ];
      const defaultColors = [tok.secondary, pal.paleBar, tok.pos, tok.sky, tok.warn];
      const traces: any[] = series.map((s, idx) => {
        const col = s.color || defaultColors[idx % defaultColors.length];
        const ys = (s.y || []).map(Number);
        return {
          name: s.name,
          type: "bar",
          x,
          y: ys,
          marker: { color: col },
          text: s.text || ys.map((v: number) => fmtNum(v, data?.barFmt)),
          textposition: barmode === "stack" ? "inside" : "outside",
          textfont: { size: 10.5, color: barmode === "stack" ? "#FFFFFF" : pal.textColor },
          hovertemplate: `%{x}<br>${s.name}: %{y}<extra></extra>`,
        };
      });
      const shapes: any[] = [];
      const annotations: any[] = [];
      if (refY !== undefined) {
        const rc = data.ref.color || tok.neg;
        shapes.push({
          type: "line",
          xref: "paper",
          x0: 0,
          x1: 1,
          yref: "y",
          y0: refY,
          y1: refY,
          line: { color: rc, width: 1.8, dash: "dash" },
        });
        if (data.ref.label) {
          annotations.push({
            xref: "paper",
            x: 0.01,
            xanchor: "left",
            yref: "y",
            y: refY,
            yanchor: "bottom",
            yshift: 4,
            text: `<b>${data.ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: rc },
          });
        }
      }
      return buildBasePlotly(
        traces,
        {
          barmode,
          yaxis: {
            range: yRange,
            tickprefix: data?.tickprefix || "",
            ticksuffix: data?.ticksuffix || "",
          },
          shapes,
          annotations,
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "line",
    summary: "Clean multi-series trend line chart with optional point labels, yRange, and reference line.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Period labels." },
      {
        key: "series",
        kind: "list",
        required: true,
        type: `{ name, y: (number | null)[], color?, dash?: ${LINE_DASH}, showLabels?: boolean }[]`,
        desc: "Lines; `showLabels` prints every point value.",
      },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Point label format. ${FMT_DESC}` },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix." },
      { key: "ticksuffix", kind: "string", type: "string", desc: "Y-axis tick suffix, e.g. `%`." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range override." },
      { key: "ref", kind: "map", type: "{ y, label?, color? }", desc: "Dashed horizontal reference line." },
    ],
    example: `title: 毛利率趋势对比\nunit: "%"\nx: [24Q1, 24Q2, 24Q3, 24Q4]\nseries:\n  - { name: 公司 A, y: [42, 46, 51, 55] }\n  - { name: 公司 B, y: [35, 36, 38, 39] }`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const series: any[] = data?.series || [];
      const hasLabels = series.some((s) => s.showLabels);
      const nums = series
        .flatMap((s) => s.y || [])
        .filter((v: any) => v !== null && v !== undefined)
        .map(Number);
      if (data?.ref?.y !== undefined) nums.push(Number(data.ref.y));
      let yRange = data?.yRange;
      if (!yRange && hasLabels && nums.length > 0) {
        const minV = Math.min(...nums);
        const maxV = Math.max(...nums);
        const span = Math.max(1, maxV - minV);
        yRange = [
          Number((minV >= 0 ? Math.max(0, minV - span * 0.12) : minV - span * 0.15).toFixed(2)),
          Number((maxV + span * 0.22).toFixed(2)),
        ];
      }
      const traces = series.map((s, idx) => ({
        name: s.name,
        type: "scatter",
        mode: s.showLabels ? "lines+markers+text" : "lines+markers",
        x,
        y: s.y,
        line: { color: s.color || pal.colorway[idx % pal.colorway.length], width: 2.6, dash: s.dash || "solid" },
        marker: { size: 7 },
        text: s.showLabels
          ? (s.y || []).map((v: any) => (v !== null && v !== undefined ? fmtNum(Number(v), data?.valFmt) : ""))
          : undefined,
        textposition: "top center",
      }));
      const shapes: any[] = [];
      const annotations: any[] = [];
      if (data?.ref?.y !== undefined) {
        const ry = Number(data.ref.y);
        const rc = data.ref.color || tok.neg;
        shapes.push({
          type: "line",
          xref: "paper",
          x0: 0,
          x1: 1,
          yref: "y",
          y0: ry,
          y1: ry,
          line: { color: rc, width: 1.6, dash: "dash" },
        });
        if (data.ref.label) {
          annotations.push({
            xref: "paper",
            x: 0.01,
            xanchor: "left",
            yref: "y",
            y: ry,
            yanchor: "bottom",
            yshift: 4,
            text: `<b>${data.ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10.5, color: rc },
          });
        }
      }
      return buildBasePlotly(
        traces,
        {
          yaxis: {
            ticksuffix: data?.ticksuffix || "",
            tickprefix: data?.tickprefix || "",
            ...(yRange ? { range: yRange } : {}),
          },
          shapes,
          annotations,
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "scatter",
    summary: "Peer positioning / valuation scatter or bubble chart with optional quadrant crosshairs and OLS regression line.",
    fields: [
      ...CHART_COMMON,
      {
        key: "points",
        kind: "list",
        required: true,
        type: "({ label, x, y, size?, group?, tone?, pos? } | [label, x, y, tone?])[]",
        desc: "Data points. `tone` (`em | pos | neg | warn`) highlights key peers; `size` scales bubbles; `pos` sets Plotly textposition (default `top center`).",
      },
      { key: "xLabel", kind: "string", type: "string", desc: "X-axis title." },
      { key: "yLabel", kind: "string", type: "string", desc: "Y-axis title." },
      { key: "xPrefix", kind: "string", type: "string", desc: "X-axis tick prefix." },
      { key: "xSuffix", kind: "string", type: "string", desc: "X-axis tick suffix, e.g. `%`." },
      { key: "yPrefix", kind: "string", type: "string", desc: "Y-axis tick prefix." },
      { key: "ySuffix", kind: "string", type: "string", desc: "Y-axis tick suffix, e.g. `x`." },
      { key: "xRange", kind: "list", type: RANGE_TYPE, desc: "X-axis range override." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range override." },
      { key: "xRef", kind: "map", type: "{ x, label? }", desc: "Vertical dashed median/threshold line." },
      { key: "yRef", kind: "map", type: "{ y, label? }", desc: "Horizontal dashed median/threshold line." },
      { key: "trendline", kind: "boolean", type: "boolean", desc: "Overlay OLS linear regression line with R² label." },
    ],
    example: `title: 全球半导体同业估值回归\nunit: 27E EV/EBITDA vs 营收增速\nxLabel: 27E 营收增速 (%)\nyLabel: 27E EV/EBITDA (x)\nxSuffix: "%"\nySuffix: "x"\ntrendline: true\npoints:\n  - { label: NVDA, x: 38, y: 24.5, tone: em }\n  - { label: AMD, x: 26, y: 19.2 }\n  - { label: AVGO, x: 22, y: 21.0 }\n  - { label: MU, x: 31, y: 9.8, tone: pos }`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const rawPts: any[] = Array.isArray(data?.points) ? data.points : [];
      const pts = rawPts.map((p) => {
        if (Array.isArray(p)) {
          return { label: String(p[0] ?? ""), x: Number(p[1] ?? 0), y: Number(p[2] ?? 0), tone: p[3] };
        }
        return {
          label: String(p?.label ?? ""),
          x: Number(p?.x ?? 0),
          y: Number(p?.y ?? 0),
          size: p?.size !== undefined ? Number(p.size) : undefined,
          group: p?.group ? String(p.group) : undefined,
          tone: p?.tone,
          pos: p?.pos ? String(p.pos) : undefined,
        };
      });

      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      const minX = Math.min(...xs, data?.xRef?.x !== undefined ? Number(data.xRef.x) : Infinity);
      const maxX = Math.max(...xs, data?.xRef?.x !== undefined ? Number(data.xRef.x) : -Infinity);
      const minY = Math.min(...ys, data?.yRef?.y !== undefined ? Number(data.yRef.y) : Infinity);
      const maxY = Math.max(...ys, data?.yRef?.y !== undefined ? Number(data.yRef.y) : -Infinity);
      const spanX = Math.max(1, maxX - minX);
      const spanY = Math.max(1, maxY - minY);
      const xRange = data?.xRange || [Number((minX - spanX * 0.18).toFixed(2)), Number((maxX + spanX * 0.2).toFixed(2))];
      const yRange = data?.yRange || [Number((minY - spanY * 0.16).toFixed(2)), Number((maxY + spanY * 0.22).toFixed(2))];

      const sizes = pts.map((p) => p.size).filter((v): v is number => v !== undefined);
      const maxSz = sizes.length ? Math.max(...sizes, 1) : 1;
      const toMarkerSize = (sz?: number) => (sz !== undefined ? Math.max(9, Math.min(28, 9 + (sz / maxSz) * 19)) : 10);

      const toneCol = (t?: string) => {
        const s = String(t || "").toLowerCase();
        if (s === "pos") return tok.pos;
        if (s === "neg") return tok.neg;
        if (s === "warn") return tok.warn;
        if (s === "em") return tok.secondary;
        return pal.mutedText;
      };

      const hasGroups = pts.some((p) => p.group);
      const traces: any[] = [];
      if (hasGroups) {
        const groups = Array.from(new Set(pts.map((p) => p.group || "Other")));
        groups.forEach((g, idx) => {
          const sub = pts.filter((p) => (p.group || "Other") === g);
          const col = pal.colorway[idx % pal.colorway.length];
          traces.push({
            name: g,
            type: "scatter",
            mode: "markers+text",
            x: sub.map((p) => p.x),
            y: sub.map((p) => p.y),
            text: sub.map((p) => p.label),
            textposition: sub.map((p) => p.pos || "top center"),
            textfont: { size: 10.5, color: pal.textColor },
            marker: {
              size: sub.map((p) => toMarkerSize(p.size)),
              color: sub.map((p) => (p.tone ? toneCol(p.tone) : col)),
              line: { color: pal.plotBg, width: 1.5 },
            },
            hovertemplate: "%{text}<br>X: %{x}<br>Y: %{y}<extra></extra>",
          });
        });
      } else {
        traces.push({
          name: "Peers",
          type: "scatter",
          mode: "markers+text",
          x: xs,
          y: ys,
          text: pts.map((p) => p.label),
          textposition: pts.map((p) => p.pos || "top center"),
          textfont: { size: 10.5, color: pal.textColor },
          marker: {
            size: pts.map((p) => toMarkerSize(p.size)),
            color: pts.map((p) => toneCol(p.tone)),
            line: { color: pal.plotBg, width: 1.5 },
          },
          showlegend: false,
          hovertemplate: "%{text}<br>X: %{x}<br>Y: %{y}<extra></extra>",
        });
      }

      const shapes: any[] = [];
      const annotations: any[] = [];

      if (data?.trendline && pts.length >= 2) {
        const n = pts.length;
        const meanX = xs.reduce((a, b) => a + b, 0) / n;
        const meanY = ys.reduce((a, b) => a + b, 0) / n;
        let num = 0;
        let den = 0;
        for (let i = 0; i < n; i++) {
          num += (xs[i] - meanX) * (ys[i] - meanY);
          den += (xs[i] - meanX) ** 2;
        }
        if (den > 1e-9) {
          const slope = num / den;
          const intercept = meanY - slope * meanX;
          const ssTot = ys.reduce((a, y) => a + (y - meanY) ** 2, 0);
          const ssRes = ys.reduce((a, y, i) => a + (y - (slope * xs[i] + intercept)) ** 2, 0);
          const r2 = ssTot > 1e-9 ? Math.max(0, 1 - ssRes / ssTot) : 0;
          const tx0 = Math.min(...xs);
          const tx1 = Math.max(...xs);
          traces.push({
            name: `OLS (R²=${r2.toFixed(2)})`,
            type: "scatter",
            mode: "lines",
            x: [tx0, tx1],
            y: [slope * tx0 + intercept, slope * tx1 + intercept],
            line: { color: pal.axisColor, width: 1.8, dash: "dash" },
            hoverinfo: "skip",
          });
          if (!hasGroups) {
            annotations.push({
              xref: "paper",
              x: 0.99,
              xanchor: "right",
              yref: "paper",
              y: 0.02,
              yanchor: "bottom",
              text: `<b>OLS R² = ${r2.toFixed(2)}</b>`,
              showarrow: false,
              bgcolor: pal.badgeBg,
              borderpad: 3,
              font: { size: 10.5, color: pal.mutedText },
            });
          }
        }
      }

      if (data?.xRef?.x !== undefined) {
        const rx = Number(data.xRef.x);
        shapes.push({
          type: "line",
          xref: "x",
          x0: rx,
          x1: rx,
          yref: "paper",
          y0: 0,
          y1: 1,
          line: { color: pal.axisColor, width: 1.2, dash: "dot" },
        });
        if (data.xRef.label) {
          annotations.push({
            xref: "x",
            x: rx,
            xanchor: "left",
            xshift: 4,
            yref: "paper",
            y: 1,
            yanchor: "top",
            text: data.xRef.label,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10, color: pal.mutedText },
          });
        }
      }
      if (data?.yRef?.y !== undefined) {
        const ry = Number(data.yRef.y);
        shapes.push({
          type: "line",
          xref: "paper",
          x0: 0,
          x1: 1,
          yref: "y",
          y0: ry,
          y1: ry,
          line: { color: pal.axisColor, width: 1.2, dash: "dot" },
        });
        if (data.yRef.label) {
          annotations.push({
            xref: "paper",
            x: 0.99,
            xanchor: "right",
            yref: "y",
            y: ry,
            yanchor: "bottom",
            yshift: 3,
            text: data.yRef.label,
            showarrow: false,
            bgcolor: pal.badgeBg,
            font: { size: 10, color: pal.mutedText },
          });
        }
      }

      return buildBasePlotly(
        traces,
        {
          xaxis: {
            type: "linear",
            range: xRange,
            showgrid: true,
            gridcolor: pal.gridColor,
            zeroline: false,
            title: data?.xLabel ? { text: data.xLabel, font: { size: 11, color: pal.mutedText }, standoff: 6 } : undefined,
            tickprefix: data?.xPrefix || "",
            ticksuffix: data?.xSuffix || "",
          },
          yaxis: {
            range: yRange,
            zeroline: false,
            title: data?.yLabel ? { text: data.yLabel, font: { size: 11, color: pal.mutedText }, standoff: 6 } : undefined,
            tickprefix: data?.yPrefix || "",
            ticksuffix: data?.ySuffix || "",
          },
          shapes,
          annotations,
          margin: { b: data?.xLabel ? 44 : 32, l: data?.yLabel ? 56 : 42, r: 22 },
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "heatmap",
    summary: "Numeric 2D sensitivity, seasonality, or correlation heatmap with auto-contrasted value labels.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Column labels." },
      { key: "y", kind: "list", required: true, type: "string[]", desc: "Row labels (top to bottom)." },
      { key: "z", kind: "list", required: true, type: "number[][]", desc: "2D numeric matrix aligned with `y` (rows) × `x` (cols)." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Cell value format. ${FMT_DESC}` },
      { key: "colorscale", kind: "string", type: "diverging | blue | teal", desc: "Color ramp. Default `diverging` (red → neutral → teal)." },
      { key: "zmid", kind: "number", type: "number", desc: "Optional midpoint for diverging scale (e.g. `0` or spot price)." },
    ],
    example: `title: DCF 每股估值敏感度热力图\nunit: USD / Share\nx: ["g=2.0%", "g=2.5%", "g=3.0%"]\ny: ["WACC 8.0%", "WACC 9.0%", "WACC 10.0%"]\nz:\n  - [218, 234, 254]\n  - [182, 194, 208]\n  - [155, 164, 174]\nvalFmt: "\${:.0f}"\nzmid: 190`,
    compile(data, ctx) {
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const y: string[] = [...(data?.y || [])].reverse();
      const z: number[][] = [...(data?.z || [])].reverse().map((row: any[]) => (row || []).map(Number));
      const flat = z.flat().filter((v) => Number.isFinite(v));
      const minZ = Math.min(...flat, 0);
      const maxZ = Math.max(...flat, 1);
      const spanZ = Math.max(1e-9, maxZ - minZ);
      const csName = String(data?.colorscale || "diverging").toLowerCase();
      const colorscale =
        csName === "blue"
          ? [
              [0, ctx.theme.isDark ? "#162338" : "#F1F5F9"],
              [0.5, ctx.theme.isDark ? "#1D4ED8" : "#93C5FD"],
              [1, ctx.theme.isDark ? "#60A5FA" : "#1E3A8A"],
            ]
          : csName === "teal"
          ? [
              [0, ctx.theme.isDark ? "#162338" : "#F0FDFA"],
              [0.5, "#5EEAD4"],
              [1, "#0F766E"],
            ]
          : [
              [0, ctx.theme.isDark ? "#991B1B" : "#FCA5A5"],
              [0.5, ctx.theme.isDark ? "#1E293B" : "#F8FAFC"],
              [1, ctx.theme.isDark ? "#0F766E" : "#5EEAD4"],
            ];

      const trace: any = {
        type: "heatmap",
        x,
        y,
        z,
        colorscale,
        showscale: false,
        xgap: 2,
        ygap: 2,
        hovertemplate: "%{y} · %{x}: %{z}<extra></extra>",
      };
      if (data?.zmid !== undefined) trace.zmid = Number(data.zmid);

      const annotations: any[] = [];
      z.forEach((row, rIdx) => {
        row.forEach((val, cIdx) => {
          const norm = (val - minZ) / spanZ;
          const darkCell = (csName === "blue" || csName === "teal") && norm > 0.65 && !ctx.theme.isDark;
          annotations.push({
            x: x[cIdx],
            y: y[rIdx],
            text: `<b>${fmtNum(val, data?.valFmt)}</b>`,
            showarrow: false,
            font: { size: 11.5, color: darkCell ? "#FFFFFF" : pal.textColor },
          });
        });
      });

      const maxLblW = Math.max(4, ...y.map((l) => cjkWidth(l)));
      const leftMargin = Math.min(160, Math.max(76, Math.round(maxLblW * 11 + 16)));
      return buildBasePlotly(
        [trace],
        {
          xaxis: { type: "category", showgrid: false, side: "top" },
          yaxis: { type: "category", showgrid: false, zeroline: false },
          annotations,
          showlegend: false,
          margin: { t: 34, l: leftMargin, r: 16, b: 18 },
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
  {
    id: "echarts",
    summary: "Native Apache ECharts option (declarative YAML or JSON).",
    fields: [...CHART_COMMON.filter(f => f.key !== "notes"), {key:"option",kind:"map",type:"EChartsOption",required:true,desc:"ECharts series and axes; use declarative formatter strings."}],
    example: "option:\n  xAxis: {type: category, data: [Q1, Q2]}\n  yAxis: {type: value}\n  series: [{type: bar, data: [21, 24]}]",
    validate(data) {
      const series = data?.option?.series;
      return series && (Array.isArray(series) ? series.length && series.every(s => s?.type) : series.type) ? [] : ["option.series must name at least one series type"];
    },
    compile(data, ctx) { return buildBasePlotly([], {}, ctx, data?.title, data?.unit, data?.height); },
  },
  {
    id: "plotly",
    summary: "Universal raw Plotly escape hatch (`data` + `layout` YAML/JSON) automatically styled with active theme.",
    fields: [
      ...CHART_COMMON,
      { key: "data", kind: "list", required: true, type: "Plotly trace[]", desc: "Raw Plotly traces (Plotly 2.35 schema)." },
      {
        key: "layout",
        kind: "map",
        type: "Plotly layout",
        desc: "Merged with theme defaults: your `xaxis` / `yaxis` / `legend` / `margin` / `showlegend` keys override them; `font`, `colorway`, `paper_bgcolor`, `plot_bgcolor`, `hoverlabel` always come from the theme.",
      },
    ],
    example: `title: 自定义散点象限图\nunit: EV/Sales vs YoY Growth\ndata:\n  - { type: scatter, mode: markers+text, x: [15, 32], y: [8, 18], text: [Peer A, Peer B] }`,
    compile(data, ctx) {
      return buildBasePlotly(
        Array.isArray(data?.data) ? data.data : [],
        data?.layout || {},
        ctx,
        data?.title,
        data?.unit,
        data?.height,
        data?.notes
      );
    },
  },
];

export function registerBuiltinCharts(): void {
  for (const c of BUILTIN_CHARTS) {
    ChartRegistry.register(c);
  }
}
