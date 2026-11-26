// Kept self-contained so the export and Doctor can embed precisely the same renderer.
export async function drawChart(
  el: HTMLElement,
  spec: any,
  plotly: any,
  echarts: any,
) {
  if (!spec.option)
    return plotly.newPlot(el, spec.data, spec.layout, spec.config);
  const chart =
    echarts.getInstanceByDom(el) ||
    echarts.init(el, null, {
      renderer: "svg",
      width: el.clientWidth || spec.widthPx,
      height: el.clientHeight || spec.heightPx,
    });
  chart.setOption({ ...spec.option, animation: false }, { notMerge: true });
  chart.getZr().flush();
  return chart;
}
