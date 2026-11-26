// Semantic chart recipes already calculate totals, regression lines, axis ranges and
// formatted labels. Preserve that geometry and encode it for ECharts without loading Plotly.
import type { CompiledPlotlySpec, ThemeSpec } from "./types";

const PAPER = [
  "#203D5B",
  "#57778B",
  "#98764A",
  "#548078",
  "#985C62",
  "#827795",
];
const NIGHT = [
  "#AEC9DE",
  "#87B7AE",
  "#D4B681",
  "#A69BC2",
  "#DD9CA2",
  "#A5AFBA",
];

export function chartDefaults(theme: ThemeSpec) {
  return {
    color: theme.isDark ? NIGHT : PAPER,
    textStyle: {
      color: theme.tokens.ink,
      fontFamily: theme.tokens.fontSans,
      fontSize: 12,
    },
  };
}

export function semanticOption(
  id: string,
  spec: CompiledPlotlySpec,
  theme: ThemeSpec,
) {
  const palette = theme.isDark ? NIGHT : PAPER;
  const ink = theme.tokens.ink;
  const muted = theme.tokens.muted;
  const colors = new Map<string, string>(
    theme.chartPalette.colorway.map((c, i) => [c, palette[i % palette.length]]),
  );
  colors.set(theme.tokens.primary, palette[0]);
  colors.set(theme.tokens.secondary, palette[1]);
  colors.set(theme.tokens.pos, theme.isDark ? "#85B8A8" : "#397663");
  colors.set(theme.tokens.neg, theme.isDark ? "#D79A9A" : "#A04F54");
  const paint = (c: string) => colors.get(c) ?? c;
  const { layout: l, data } = spec;
  const horizontal = data.some((t) => t.orientation === "h");
  const heat = id === "heatmap";
  const numbers = id === "scatter";
  const axis = (a: any, category: boolean, labels: any[]) => ({
    type: category ? "category" : "value",
    data: category ? labels.map(String) : undefined,
    min: category ? undefined : a?.range?.[0],
    max: category ? undefined : a?.range?.[1],
    name: typeof a?.title === "string" ? a.title : a?.title?.text,
    nameLocation: "middle",
    nameGap: 32,
    axisTick: { show: false },
    axisLabel: {
      color: muted,
      fontSize: 11,
      hideOverlap: true,
      formatter: (a?.tickprefix || "") + "{value}" + (a?.ticksuffix || ""),
    },
    axisLine: {
      show: true,
      lineStyle: { color: theme.chartPalette.axisColor },
    },
    splitLine: {
      show: !category && a?.showgrid !== false,
      lineStyle: { type: "dashed", color: theme.chartPalette.gridColor },
    },
  });
  const xCategory = heat || (!horizontal && !numbers);
  const yCategory = heat || horizontal;
  const opt: any = {
    animation: false,
    color: palette,
    textStyle: { color: ink, fontFamily: theme.tokens.fontSans, fontSize: 12 },
    grid: {
      left: horizontal ? Math.max(64, l.margin?.l || 0) : 58,
      right: Math.max(l.margin?.r || 0, l.yaxis2 ? 60 : 34),
      top: 40,
      bottom: 44,
      containLabel: false,
    },
    tooltip: { trigger: "item", renderMode: "richText" },
    legend: {
      top: 2,
      itemWidth: 14,
      itemHeight: 8,
      textStyle: { color: muted, fontSize: 11 },
      data: [],
    },
    xAxis: axis(l.xaxis, xCategory, data[0]?.x || []),
    yAxis: axis(l.yaxis, yCategory, data[0]?.y || []),
    series: [],
  };
  if (l.yaxis2)
    opt.yAxis = [
      opt.yAxis,
      {
        ...axis(l.yaxis2, false, []),
        position: "right",
        splitLine: { show: false },
      },
    ];
  for (const t of data) {
    const name = t.name || "";
    if (
      name &&
      t.showlegend !== false &&
      l.showlegend !== false &&
      !opt.legend.data.includes(name)
    )
      opt.legend.data.push(name);
    if (heat) {
      const cells = t.z.flatMap((row: any[], y: number) =>
        row.flatMap((v, x) => (v == null ? [] : [[x, y, v]])),
      );
      const values = cells.map((p: number[]) => p[2]);
      let min = Math.min(...values),
        max = Math.max(...values);
      if (Number.isFinite(t.zmid)) {
        const span = Math.max(max - t.zmid, t.zmid - min);
        min = t.zmid - span;
        max = t.zmid + span;
      }
      opt.visualMap = {
        show: false,
        min,
        max,
        inRange: {
          color: Array.isArray(t.colorscale)
            ? t.colorscale.map((s: any) => s[1])
            : ["#B96E6C", "#F4F2EF", "#537C88"],
        },
      };
      opt.series.push({
        type: "heatmap",
        data: cells,
        itemStyle: { borderWidth: 1, borderColor: theme.tokens.canvas },
      });
      continue;
    }
    const values = horizontal ? t.x : t.y;
    const points = (values || []).map((v: any, i: number) => {
      const label = Array.isArray(t.text) ? t.text[i] : undefined;
      const color = Array.isArray(t.marker?.color)
        ? t.marker.color[i]
        : t.marker?.color;
      return {
        value: [
          xCategory ? String(t.x[i]) : t.x[i],
          yCategory ? String(t.y[i]) : t.y[i],
        ],
        symbolSize: Array.isArray(t.marker?.size)
          ? t.marker.size[i]
          : t.marker?.size,
        itemStyle: color ? { color: paint(color) } : undefined,
        label:
          label != null && label !== ""
            ? {
                show: true,
                formatter: String(label).replace(/<[^>]+>/g, ""),
                position: horizontal
                  ? "right"
                  : t.textposition === "inside"
                    ? "inside"
                    : "top",
                fontSize: 11,
              }
            : undefined,
      };
    });
    if (t.type === "waterfall" || t.base) {
      let level = 0;
      const intervals = values.map((v: number, i: number) => {
        const start = t.base
          ? t.base[i]
          : t.measure[i] === "relative"
            ? level
            : 0;
        const end = t.base
          ? start + v
          : t.measure[i] === "total"
            ? level
            : start + v;
        level = end;
        return [Math.min(start, end), Math.abs(end - start)];
      });
      opt.series.push({
        type: "bar",
        stack: "interval",
        stackStrategy: "all",
        silent: true,
        itemStyle: { opacity: 0 },
        tooltip: { show: false },
        data: intervals.map((v: number[]) => v[0]),
      });
      opt.series.push({
        type: "bar",
        name,
        stack: "interval",
        stackStrategy: "all",
        data: intervals.map((v: number[], i: number) => ({
          value: v[1],
          label: points[i].label,
          itemStyle: {
            color:
              t.type === "waterfall" && t.measure[i] === "relative"
                ? paint(values[i] < 0 ? theme.tokens.neg : theme.tokens.pos)
                : palette[0],
          },
        })),
      });
      continue;
    }
    const type =
      t.type === "bar" ? "bar" : t.mode?.includes("lines") ? "line" : "scatter";
    if (t.fill === "tonexty") {
      const upper = data[data.indexOf(t) - 1];
      if (upper) {
        opt.series.push({
          type: "line",
          silent: true,
          stack: "fan",
          stackStrategy: "all",
          symbol: "none",
          lineStyle: { opacity: 0 },
          tooltip: { show: false },
          data: t.y,
        });
        opt.series.push({
          type: "line",
          silent: true,
          stack: "fan",
          stackStrategy: "all",
          symbol: "none",
          lineStyle: { opacity: 0 },
          areaStyle: { color: palette[1], opacity: 0.15 },
          tooltip: { show: false },
          data: t.y.map((v: any, i: number) =>
            v == null || upper.y[i] == null ? null : upper.y[i] - v,
          ),
        });
      }
    }
    opt.series.push({
      type,
      name,
      data: points,
      yAxisIndex: t.yaxis === "y2" ? 1 : 0,
      stack: type === "bar" && l.barmode === "stack" ? "bars" : undefined,
      showSymbol: t.mode?.includes("markers"),
      symbol: t.marker?.symbol === "diamond" ? "diamond" : "circle",
      lineStyle: {
        color: paint(t.line?.color),
        width: t.line?.width || 2,
        type:
          t.line?.dash === "dash"
            ? "dashed"
            : t.line?.dash === "dot"
              ? "dotted"
              : "solid",
      },
      itemStyle: {
        color: paint(
          t.line?.color ||
            (!Array.isArray(t.marker?.color) && t.marker?.color) ||
            palette[opt.series.length % palette.length],
        ),
      },
      labelLayout: { hideOverlap: true },
    });
  }
  const first = opt.series.find((s: any) => !s.silent);
  if (first) {
    first.markLine = {
      symbol: "none",
      silent: true,
      label: { show: false },
      data: (l.shapes || [])
        .filter((s: any) => s.type === "line")
        .map((s: any) => ({
          ...(s.xref === "paper" ? { yAxis: s.y0 } : { xAxis: s.x0 }),
          lineStyle: { type: "dashed", color: paint(s.line?.color) || muted },
        })),
    };
    const xValues = data.flatMap((t) => t.x || []),
      yValues = data.flatMap((t) => t.y || []);
    const coord = (
      value: any,
      ref: string,
      axis: any,
      cat: boolean,
      vs: any[],
    ) =>
      ref !== "paper"
        ? value
        : cat
          ? vs[Math.round(value * (vs.length - 1))]
          : axis?.range
            ? axis.range[0] + value * (axis.range[1] - axis.range[0])
            : undefined;
    first.markPoint = {
      silent: true,
      symbolSize: 0,
      label: { show: true, color: ink, fontSize: 11 },
      data: (l.annotations || [])
        .map((a: any) => ({
          coord: [
            coord(a.x, a.xref, l.xaxis, xCategory, xValues),
            coord(a.y, a.yref, l.yaxis, yCategory, yValues),
          ],
          label: {
            formatter: String(a.text || "").replace(/<[^>]+>/g, ""),
            color: a.font?.color ? paint(a.font.color) : ink,
            position: heat
              ? "inside"
              : a.xanchor === "right"
                ? "left"
                : a.xanchor === "left"
                  ? "right"
                  : "top",
            offset: [a.ax || a.xshift || 0, a.yref === "paper" && a.y === 1 && horizontal ? -20 : a.ay || -(a.yshift || 0)],
          },
        }))
        .filter((p: any) => p.coord.every((v: any) => v != null)),
    };
  }
  return opt;
}
