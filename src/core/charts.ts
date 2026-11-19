import { ChartRegistry } from "./registries";
import type { ChartSpec, CompiledPlotlySpec, FieldSpec, RenderContext } from "./types";

const FMT_TYPE = `"prefix{:.Nf}suffix"`;
const FMT_DESC = "Number format: `{:.Nf}` with optional literal prefix/suffix, e.g. `\"${:.0f}\"`, `\"{:.1f}%\"`.";
const RANGE_TYPE = "[min, max]";

const CHART_COMMON: FieldSpec[] = [
  { key: "title", kind: "string", type: "string", desc: "Exhibit header above the chart." },
  { key: "unit", kind: "string", type: "string", desc: "Unit note, right-aligned in the exhibit header." },
  {
    key: "height",
    kind: "number",
    type: "px",
    desc: "Plot height override. Default fills the slot (minus header and `@takeaway` strip); minimum 180.",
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
  heightOverride?: number
): CompiledPlotlySpec {
  const pal = ctx.theme.chartPalette;
  const tok = ctx.theme.tokens;
  const headerDeduct = title || unit ? 28 : 0;
  const takeawayDeduct = ctx.hasTakeaway ? 52 : 0;
  const computedHeight = Math.max(
    180,
    heightOverride ? Number(heightOverride) : ctx.slotDim.heightPx - headerDeduct - takeawayDeduct
  );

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
    config: { responsive: true, displayModeBar: false },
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
    summary: "Think-Cell attribution waterfall bridge (`start` / `delta` / `total`) with optional ceiling/floor line.",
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
      const yRange = data?.yRange || [0, Number((maxPeak * 1.22).toFixed(2))];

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
          annotations.push({
            xref: "paper",
            x: 0.01,
            xanchor: "left",
            yref: "y",
            y: ry,
            yanchor: "bottom",
            yshift: 4,
            text: `<b>${ref.label}</b>`,
            showarrow: false,
            bgcolor: pal.badgeBg,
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
        data?.height
      );
    },
  },
  {
    id: "stacked-combo",
    summary: "Think-Cell stacked column with auto stack totals, suppressed tiny slivers, and pill-backed line overlay.",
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
        data?.height
      );
    },
  },
  {
    id: "dual-axis",
    summary: "Grouped column (left axis) + non-overlapping upper-band secondary line (right axis).",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Category axis labels." },
      { key: "bars", kind: "list", required: true, type: SERIES_BAR_TYPE, desc: "Grouped series on the left axis, labels outside bars." },
      {
        key: "line",
        kind: "map",
        type: `{ name, y: number[], color?, dash?: ${LINE_DASH}, suffix?, text?: string[] }`,
        desc: "Right-axis line kept in the upper band. `suffix` defaults to `%`.",
      },
      { key: "barFmt", kind: "string", type: FMT_TYPE, desc: `Bar label format. ${FMT_DESC}` },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Left axis range." },
      { key: "y2Range", kind: "list", type: RANGE_TYPE, desc: "Right axis range." },
    ],
    example: `title: HBM 供需对比与晶圆消耗占比\nunit: 左轴：EB｜右轴：%\nx: [2025A, 2026E, 2027E]\nbars:\n  - { name: 需求, y: [2.08, 3.61, 5.99] }\n  - { name: 供给, y: [2.30, 3.54, 4.85] }\nline:\n  name: 晶圆占比\n  y: [19, 22, 27]\n  suffix: "%"`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const bars: any[] = data?.bars || [];
      const line = data?.line;

      const maxBar = Math.max(1, ...bars.flatMap((b) => (b.y || []).map(Number)));
      const yRange = data?.yRange || [0, Number((maxBar * (line ? 1.48 : 1.22)).toFixed(2))];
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
          textfont: { size: 10.5, color: col },
          hovertemplate: `%{x}<br>${b.name}: %{y}<extra></extra>`,
        };
      });

      const layout: Record<string, any> = { barmode: "group", yaxis: { range: yRange } };
      if (line && Array.isArray(line.y)) {
        const lc = line.color || tok.neg;
        const lys = line.y.map(Number);
        const suf = line.suffix ?? "%";
        const minL = Math.min(...lys);
        const maxL = Math.max(...lys);
        const spanL = Math.max(maxL - minL, maxL * 0.25, 1);
        layout.yaxis2 = {
          overlaying: "y",
          side: "right",
          range: data?.y2Range || [0, Number((maxL + spanL * 0.35).toFixed(1))],
          ticksuffix: suf,
        };
        traces.push({
          name: line.name,
          type: "scatter",
          mode: "lines+markers+text",
          yaxis: "y2",
          x,
          y: lys,
          line: { color: lc, width: 2.5, dash: line.dash || "dot" },
          marker: { size: 7.5, color: lc, line: { color: pal.plotBg, width: 1.5 } },
          text: line.text || lys.map((v: number) => `${v}${suf}`),
          textposition: "top center",
          textfont: { size: 10.5, color: lc },
          hovertemplate: `%{x}<br>${line.name}: %{y}${suf}<extra></extra>`,
        });
      }

      return buildBasePlotly(traces, layout, ctx, data?.title, data?.unit, data?.height);
    },
  },
  {
    id: "football-field",
    summary: "IB Valuation / Price-Band floating horizontal range bars with actual/spot markers and reference line.",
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
          name: data?.rangeName || "估值 / 合约区间",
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
          name: data?.actualName || "中枢 / 当前实绩",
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
          name: data?.spotName || "现货 / 边界锚",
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
        data?.height
      );
    },
  },
  {
    id: "scenario-fan",
    summary: "Historical solid actuals branching into Bull / Base / Bear shaded forecast corridor.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Period labels." },
      { key: "hist", kind: "list", required: true, type: "(number | null)[]", desc: "Actuals; `null` after the last actual." },
      { key: "bull", kind: "list", required: true, type: "(number | null)[]", desc: "Bull path; start at the last actual point." },
      { key: "base", kind: "list", required: true, type: "(number | null)[]", desc: "Base path; start at the last actual point." },
      { key: "bear", kind: "list", required: true, type: "(number | null)[]", desc: "Bear path; the bull–bear corridor is shaded." },
      { key: "extra", kind: "map", type: `{ name, y: (number | null)[], color?, dash?: ${LINE_DASH} }`, desc: "Optional comparison series." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Point and endpoint label format. Default \`"\${:.1f}"\`. ${FMT_DESC}` },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix. Default `$`; set `\"\"` for none." },
      { key: "yRange", kind: "list", type: RANGE_TYPE, desc: "Y-axis range." },
      { key: "histName", kind: "string", type: "string", desc: "Legend name. Default `历史实绩`." },
      { key: "bullName", kind: "string", type: "string", desc: "Legend name. Default `多头情景`." },
      { key: "baseName", kind: "string", type: "string", desc: "Legend name. Default `基准路径`." },
      { key: "bearName", kind: "string", type: "string", desc: "Legend name. Default `空头情景`." },
    ],
    example: `title: 混合均价多空扇形走廊\nunit: USD / GB\nx: [2024A, 2025A, 2026E, 2027E, 2028E]\nhist: [2.8, 4.0, 15.1, null, null]\nbull: [null, null, 15.1, 20.0, 19.5]\nbase: [null, null, 15.1, 16.5, 11.5]\nbear: [null, null, 15.1, 13.5, 6.4]`,
    compile(data, ctx) {
      const tok = ctx.theme.tokens;
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const hist = data?.hist || [];
      const bull = data?.bull || [];
      const base = data?.base || [];
      const bear = data?.bear || [];
      const fmt = data?.valFmt || "${:.1f}";

      const nums = [...hist, ...bull, ...base, ...bear, ...(data?.extra?.y || [])].filter(
        (v) => v !== null && v !== undefined
      ) as number[];
      const maxY = Math.max(...nums, 1);
      const yRange = data?.yRange || [0, Number((maxY * 1.18).toFixed(2))];

      const traces: any[] = [
        {
          name: data?.bullName || "多头情景",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: bull,
          line: { color: tok.pos, width: 2.2, dash: "dash" },
          marker: { size: 6, color: tok.pos },
        },
        {
          name: data?.bearName || "空头情景",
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
          name: data?.baseName || "基准路径",
          type: "scatter",
          mode: "lines+markers",
          x,
          y: base,
          line: { color: tok.secondary, width: 2.8 },
          marker: { size: 7.5, color: tok.secondary },
        },
        {
          name: data?.histName || "历史实绩",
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
          name: data.extra.name || "对比序列",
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
        ["多头", bull, tok.pos],
        ["基准", base, tok.secondary],
        ["空头", bear, tok.neg],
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
        data?.height
      );
    },
  },
  {
    id: "hbar",
    summary: "Ordered horizontal bar chart for peer rankings, cost curves, or segment comparisons.",
    fields: [
      ...CHART_COMMON,
      { key: "items", kind: "list", required: true, type: "[label, value, tone?][]", desc: "Bars top to bottom. `tone`: `em | pos | neg`; others render pale." },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Bar label format. ${FMT_DESC}` },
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
        if (t === "em") return tok.secondary;
        return pal.paleBar;
      });
      const maxV = Math.max(...vals.map(Math.abs), 1);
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
      return buildBasePlotly(
        [trace],
        {
          xaxis: { type: "linear", range: [0, Number((maxV * 1.18).toFixed(2))], showgrid: true, gridcolor: pal.gridColor },
          yaxis: { type: "category", showgrid: false, zeroline: false },
          margin: { l: 96, r: 36 },
        },
        ctx,
        data?.title,
        data?.unit,
        data?.height
      );
    },
  },
  {
    id: "line",
    summary: "Clean multi-series trend line chart with endpoint or point callouts.",
    fields: [
      ...CHART_COMMON,
      { key: "x", kind: "list", required: true, type: "string[]", desc: "Period labels." },
      {
        key: "series",
        kind: "list",
        required: true,
        type: `{ name, y: number[], color?, dash?: ${LINE_DASH}, showLabels?: boolean }[]`,
        desc: "Lines; `showLabels` prints every point value.",
      },
      { key: "valFmt", kind: "string", type: FMT_TYPE, desc: `Point label format. ${FMT_DESC}` },
      { key: "tickprefix", kind: "string", type: "string", desc: "Y-axis tick prefix." },
      { key: "ticksuffix", kind: "string", type: "string", desc: "Y-axis tick suffix, e.g. `%`." },
    ],
    example: `title: 毛利率趋势对比\nunit: "%"\nx: [24Q1, 24Q2, 24Q3, 24Q4]\nseries:\n  - { name: 公司 A, y: [42, 46, 51, 55] }\n  - { name: 公司 B, y: [35, 36, 38, 39] }`,
    compile(data, ctx) {
      const pal = ctx.theme.chartPalette;
      const x: string[] = data?.x || [];
      const series: any[] = data?.series || [];
      const traces = series.map((s, idx) => ({
        name: s.name,
        type: "scatter",
        mode: s.showLabels ? "lines+markers+text" : "lines+markers",
        x,
        y: s.y,
        line: { color: s.color || pal.colorway[idx % pal.colorway.length], width: 2.6, dash: s.dash || "solid" },
        marker: { size: 7 },
        text: s.showLabels ? (s.y || []).map((v: number) => fmtNum(v, data?.valFmt)) : undefined,
        textposition: "top center",
      }));
      return buildBasePlotly(
        traces,
        { yaxis: { ticksuffix: data?.ticksuffix || "", tickprefix: data?.tickprefix || "" } },
        ctx,
        data?.title,
        data?.unit,
        data?.height
      );
    },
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
        data?.height
      );
    },
  },
];

export function registerBuiltinCharts(): void {
  for (const c of BUILTIN_CHARTS) {
    ChartRegistry.register(c);
  }
}
