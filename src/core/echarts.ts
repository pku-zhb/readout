// Semantic chart recipes already calculate totals, regression lines, axis ranges and
// formatted labels. Preserve that geometry and encode it for ECharts without loading Plotly.
import type { CompiledPlotlySpec, ThemeSpec } from "./types";

// Mint Island (薄荷海岛) global ECharts palette
const PAPER = [
  "#4A96FF",
  "#FF8656",
  "#29C58F",
  "#FF607D",
  "#BD63F2",
  "#19C2DC",
];
const NIGHT = [
  "#5CA0FF",
  "#FF9369",
  "#34D399",
  "#FF738D",
  "#C87AF5",
  "#26CCE4",
];

export function chartDefaults(theme: ThemeSpec) {
  return {
    color: theme.isDark ? NIGHT : PAPER,
    textStyle: {
      color: theme.tokens.ink,
      fontFamily: theme.tokens.fontSans,
      fontSize: 12,
    },
    tooltip: {
      confine: true,
      backgroundColor: theme.isDark ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.97)",
      borderColor: theme.tokens.rule,
      borderWidth: 1,
      textStyle: { color: theme.tokens.ink, fontSize: 12 },
    },
    legend: {
      icon: "roundRect",
      itemWidth: 12,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: theme.tokens.muted, fontSize: 11 },
    },
  };
}

function niceAxisBounds(range: any): { min: number; max: number; interval: number } | undefined {
  if (!Array.isArray(range) || range.length < 2) return undefined;
  const lo = Number(range[0]);
  const hi = Number(range[1]);
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return undefined;
  const span = hi - lo;
  const rough = span / 5;
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  for (const mult of [1, 2, 2.5, 4, 5, 10]) {
    const step = Number((mult * pow).toPrecision(12));
    const min = Number((Math.floor(lo / step + 1e-9) * step).toPrecision(12));
    const max = Number((Math.ceil(hi / step - 1e-9) * step).toPrecision(12));
    const count = Math.round((max - min) / step);
    if (count >= 3 && count <= 6) {
      return { min: min === 0 ? 0 : min, max: max === 0 ? 0 : max, interval: step };
    }
  }
  const step = Number(Math.pow(10, Math.ceil(Math.log10(rough))).toPrecision(12));
  const min = Number((Math.floor(lo / step + 1e-9) * step).toPrecision(12));
  const max = Number((Math.ceil(hi / step - 1e-9) * step).toPrecision(12));
  return { min: min === 0 ? 0 : min, max: max === 0 ? 0 : max, interval: step };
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
  colors.set(theme.tokens.primary, theme.isDark ? "#CBD5E1" : "#1E293B");
  colors.set(theme.tokens.secondary, palette[0]);
  colors.set(theme.tokens.pos, theme.isDark ? "#34D399" : "#29C58F");
  colors.set(theme.tokens.neg, theme.isDark ? "#FF738D" : "#FF607D");
  const paint = (c: string) => colors.get(c) ?? c;
  const { layout: l, data } = spec;
  const horizontal = data.some((t) => t.orientation === "h");
  const heat = id === "heatmap";
  const numbers = id === "scatter";
  const hasVerticalRefLabel = (l.shapes || []).some(
    (s: any) =>
      s.type === "line" &&
      s.xref !== "paper" &&
      (l.annotations || []).some((a: any) => a.yref === "paper" && Number(a.x) === Number(s.x0)),
  );
  const axis = (a: any, category: boolean, labels: any[], showSpine: boolean) => {
    const nice = category ? undefined : niceAxisBounds(a?.range);
    return {
      type: category ? "category" : "value",
      data: category ? labels.map(String) : undefined,
      min: nice?.min,
      max: nice?.max,
      interval: nice?.interval,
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
        show: showSpine,
        lineStyle: { color: theme.chartPalette.axisColor },
      },
      splitLine: {
        show: !category && a?.showgrid !== false,
        lineStyle: { type: "dashed", color: theme.chartPalette.gridColor },
      },
    };
  };
  const xCategory = heat || (!horizontal && !numbers);
  const yCategory = heat || horizontal;
  const opt: any = {
    animation: false,
    color: palette,
    textStyle: { color: ink, fontFamily: theme.tokens.fontSans, fontSize: 12 },
    grid: {
      left: horizontal ? Math.max(64, l.margin?.l || 0) : 58,
      right: Math.max(l.margin?.r || 0, l.yaxis2 ? 60 : 34),
      top: hasVerticalRefLabel ? 54 : 42,
      bottom: 44,
      containLabel: false,
    },
    tooltip: {
      trigger: "item",
      renderMode: "richText",
      confine: true,
      backgroundColor: theme.isDark ? "rgba(15, 23, 42, 0.94)" : "rgba(255, 255, 255, 0.97)",
      borderColor: theme.tokens.rule,
      borderWidth: 1,
      textStyle: { color: ink, fontSize: 12 },
    },
    legend: {
      top: 2,
      icon: "roundRect",
      itemWidth: 12,
      itemHeight: 8,
      itemGap: 14,
      textStyle: { color: muted, fontSize: 11 },
      data: [],
    },
    xAxis: axis(l.xaxis, xCategory, data[0]?.x || [], !horizontal),
    yAxis: axis(l.yaxis, yCategory, data[0]?.y || [], horizontal),
    series: [],
  };
  if (l.yaxis2)
    opt.yAxis = [
      opt.yAxis,
      {
        ...axis(l.yaxis2, false, [], false),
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
            : ["#FF607D", "#F4F6FA", "#29C58F"],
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
    const isBarTrace = t.type === "bar";
    const isStackedTrace = isBarTrace && l.barmode === "stack";
    const points = (values || []).map((v: any, i: number) => {
      const label = Array.isArray(t.text) ? t.text[i] : undefined;
      const color = Array.isArray(t.marker?.color)
        ? t.marker.color[i]
        : t.marker?.color;
      const numVal = Number(v);
      const isNegBar = isBarTrace && !isStackedTrace && Number.isFinite(numVal) && numVal < 0;
      const pointItemStyle: Record<string, any> = {};
      if (color) pointItemStyle.color = paint(color);
      if (isNegBar) {
        pointItemStyle.borderRadius = horizontal ? [4, 0, 0, 4] : [0, 0, 4, 4];
      }
      return {
        value: [
          xCategory ? String(t.x[i]) : t.x[i],
          yCategory ? String(t.y[i]) : t.y[i],
        ],
        symbolSize: Array.isArray(t.marker?.size)
          ? t.marker.size[i]
          : t.marker?.size,
        itemStyle: Object.keys(pointItemStyle).length ? pointItemStyle : undefined,
        label:
          label != null && label !== ""
            ? {
                show: true,
                formatter: String(label).replace(/<[^>]+>/g, ""),
                position:
                  t.textposition === "inside"
                    ? "inside"
                    : horizontal
                      ? isNegBar
                        ? "left"
                        : "right"
                      : isNegBar
                        ? "bottom"
                        : "top",
                fontSize: 11,
                textBorderColor: t.textposition === "inside" ? "transparent" : theme.tokens.surface,
                textBorderWidth: t.textposition === "inside" ? 0 : 3,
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
        z: 4,
        barMaxWidth: horizontal ? 34 : 44,
        itemStyle: { color: palette[0] },
        data: intervals.map((v: number[], i: number) => ({
          value: v[1],
          label: points[i].label,
          itemStyle: {
            borderRadius: horizontal ? [4, 4, 4, 4] : [4, 4, 0, 0],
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
          areaStyle: { color: palette[0], opacity: 0.14 },
          tooltip: { show: false },
          data: t.y.map((v: any, i: number) =>
            v == null || upper.y[i] == null ? null : upper.y[i] - v,
          ),
        });
      }
    }
    const isStackedBar = type === "bar" && l.barmode === "stack";
    const seriesColor = paint(
      t.line?.color ||
        (!Array.isArray(t.marker?.color) && t.marker?.color) ||
        palette[opt.series.length % palette.length],
    );
    const seriesItemStyle: Record<string, any> = { color: seriesColor };
    if (type === "bar" && !isStackedBar) {
      seriesItemStyle.borderRadius = horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0];
    } else if (type === "line" && t.mode?.includes("markers")) {
      seriesItemStyle.borderColor = theme.tokens.surface;
      seriesItemStyle.borderWidth = 1.5;
    }
    opt.series.push({
      type,
      name,
      data: points,
      z: 4,
      yAxisIndex: t.yaxis === "y2" ? 1 : 0,
      stack: isStackedBar ? "bars" : undefined,
      barMaxWidth: type === "bar" ? (horizontal ? 32 : 44) : undefined,
      showSymbol: t.mode?.includes("markers"),
      symbol: t.marker?.symbol === "diamond" ? "diamond" : "circle",
      symbolSize: type === "line" ? 6 : undefined,
      lineStyle: {
        color: paint(t.line?.color),
        width: t.line?.width || 2.5,
        type:
          t.line?.dash === "dash"
            ? "dashed"
            : t.line?.dash === "dot"
              ? "dotted"
              : "solid",
      },
      itemStyle: seriesItemStyle,
      labelLayout: { hideOverlap: true },
    });
  }
  const first = opt.series.find((s: any) => !s.silent);
  if (first) {
    const consumedAnnotations = new Set<any>();
    const annotations: any[] = l.annotations || [];
    const markLineData = (l.shapes || [])
      .filter((s: any) => s.type === "line")
      .map((s: any) => {
        const isHoriz = s.xref === "paper";
        const matched = annotations.find((a: any) =>
          isHoriz
            ? a.xref === "paper" && Number(a.y) === Number(s.y0)
            : a.yref === "paper" && Number(a.x) === Number(s.x0),
        );
        const lineColor = paint(s.line?.color) || muted;
        const item: Record<string, any> = {
          ...(isHoriz ? { yAxis: s.y0 } : { xAxis: s.x0 }),
          lineStyle: { type: "dashed", color: lineColor },
        };
        if (matched) {
          consumedAnnotations.add(matched);
          const lblColor = matched.font?.color ? paint(matched.font.color) : lineColor;
          item.label = {
            show: true,
            formatter: String(matched.text || "").replace(/<[^>]+>/g, ""),
            color: lblColor,
            fontSize: 11,
            fontWeight: 600,
            backgroundColor: theme.chartPalette.badgeBg,
            padding: [2, 5],
            borderRadius: 3,
            position: isHoriz
              ? matched.xanchor === "right"
                ? "insideEndTop"
                : "insideStartTop"
              : "end",
            distance: isHoriz ? [0, 6] : 6,
          };
        }
        return item;
      });
    first.markLine = {
      symbol: "none",
      silent: true,
      z: 1,
      label: { show: false },
      data: markLineData,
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
      z: 6,
      symbolSize: 0,
      label: { show: true, color: ink, fontSize: 11 },
      data: annotations
        .filter((a: any) => !consumedAnnotations.has(a))
        .map((a: any) => ({
          coord: [
            coord(a.x, a.xref, l.xaxis, xCategory, xValues),
            coord(a.y, a.yref, l.yaxis, yCategory, yValues),
          ],
          label: {
            formatter: String(a.text || "").replace(/<[^>]+>/g, ""),
            color: a.font?.color ? paint(a.font.color) : ink,
            textBorderColor: heat ? "transparent" : theme.tokens.surface,
            textBorderWidth: heat ? 0 : 2.5,
            position: heat
              ? "inside"
              : a.xanchor === "right"
                ? "left"
                : a.xanchor === "left"
                  ? "right"
                  : "top",
            offset: [a.ax || a.xshift || 0, a.ay || -(a.yshift || 0)],
          },
        }))
        .filter((p: any) => p.coord.every((v: any) => v != null)),
    };
  }
  return opt;
}
