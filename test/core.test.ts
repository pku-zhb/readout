import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { compileReadout } from "../src/core/compiler";
import { fitPages, measurePages } from "../src/core/limits";
import { parseReadout, validateReadout } from "../src/core/parser";
import { renderComponentReference } from "../src/core/reference";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "../src/core/registries";
import { generateShowcaseReadout } from "../src/core/showcase";
import { buildStandaloneHtml } from "../src/obsidian/exporter";

const SAMPLE_READOUT = `---
readout: true
theme: gs-light
Author: test@agy
---

@layout: cover

\`\`\`block:cover
kicker: SECTOR DEEP DIVE
date: 2026-11-19
title: Global AI Compute & Memory Readout
subtitle: Registry-driven pure-text reading interface
kpis:
  - [-21.6%, 27E DRAM Deficit, neg]
  - [$14.5–15.8/GB, 26Q3 Realized ASP, pos]
meta:
  - [Sources, Company filings & [[Worksheet 存储行业追踪]]]
\`\`\`

---

@layout: asym-flow
@tracker: 01 · Supply & Demand | Unit: EB (1 GB = 8 Gb)
@takeaway[neg]: Physical wafer cap forces a 33% downward revision to consensus server memory attach.
@source: Filings & Feishu Model | Cross-checked

## Server demand adds +25.6 EB, exceeding the 52.1 EB physical supply ceiling

\`\`\`chart:waterfall
title: 2025A → 2027E Demand Bridge
unit: EB
ceiling: { y: 52.1, label: "27E Supply Cap 52.1 EB" }
items:
  - [2025A Base, start, 39.3]
  - [Consumer, delta, -2.4]
  - [Server & AI, delta, 29.5]
  - [2027E Demand, total]
\`\`\`

+++

\`\`\`block:kv
title: Clearing Summary
kpi: $14.5–15.8/GB
kpiSub: 26Q3 Blended ASP vs $0.34/GB NAND
kpiTone: em
rows:
  - [27E Unconstrained, 66.4 EB]
  - [27E Supply Cap, 52.1 EB, neg]
\`\`\`

+++

\`\`\`block:flow
steps:
  - [8%–11%, HBM Bit Share]
  - "×"
  - [3.0×, Wafer Penalty]
  - "="
  - [29%, Wafer Share, em]
\`\`\`

---

@layout: split-56-44
@tracker: 02 · Valuation & Scenarios
@source: Broker Consensus

## Valuation football field and bull-bear scenario fan compile cleanly

\`\`\`chart:football-field
title: Implied Valuation Range
unit: USD / Share
ref: { x: 150, label: "Spot $150" }
valFmt: "\${:.0f}"
rows:
  - { label: DCF, low: 165, high: 215, actual: 190 }
  - { label: EV/EBITDA, low: 140, high: 185, actual: 160 }
\`\`\`

+++

| Metric | 2026E | 2027E | Note |
| :--- | ---: | ---: | :--- |
| Blended ASP | $14.5/GB | $18.2/GB | [pos:A 级硬锚] |
| [total] Total Revenue | $120B | $165B | <5% variance |
`;

describe("Readout Core Compiler & Registries", () => {
  test("registers exactly two built-in themes (light, dark) with legacy aliases, plus layouts, blocks, and charts", () => {
    parseReadout(SAMPLE_READOUT);
    expect(ThemeRegistry.ids()).toEqual(["light", "dark"]);
    expect(ThemeRegistry.get("gs-light")?.id).toBe("light");
    expect(ThemeRegistry.get("ms-editorial")?.id).toBe("light");
    expect(ThemeRegistry.get("dark-boardroom")?.id).toBe("dark");
    expect(LayoutRegistry.ids()).toContain("asym-flow");
    expect(BlockRegistry.ids()).toContain("flow");
    expect(BlockRegistry.ids()).toContain("matrix");
    expect(ChartRegistry.ids()).toContain("waterfall");
    expect(ChartRegistry.ids()).toContain("football-field");
    expect(ChartRegistry.ids()).toContain("scenario-fan");
  });

  test("parses and compiles pure-text readout with zero diagnostics and preserves $ currency", () => {
    const ast = parseReadout(SAMPLE_READOUT);
    expect(ast.isReadout).toBe(true);
    expect(ast.pages.length).toBe(3);

    const compiled = compileReadout(ast);
    expect(compiled.diagnostics).toEqual([]);
    expect(compiled.charts.length).toBe(2);

    // Ensure multiple `$` currency signs on P3 table are preserved literally without math corruption
    expect(compiled.pagesHtml[2]).toContain("$14.5/GB");
    expect(compiled.pagesHtml[2]).toContain("$18.2/GB");
    expect(compiled.pagesHtml[2]).toContain("&lt;5% variance");
    expect(compiled.pagesHtml[2]).toContain("ro-pill is-pos");
    expect(compiled.pagesHtml[0]).toContain("ro-wikilink");
  });

  test("switches chart palette automatically when theme changes to dark", () => {
    const ast = parseReadout(SAMPLE_READOUT);
    const light = compileReadout(ast, "light");
    const dark = compileReadout(ast, "dark");
    expect(light.charts[0].spec.layout.plot_bgcolor).toBe("#FFFFFF");
    expect(dark.charts[0].spec.layout.plot_bgcolor).toBe("#111C2E");
  });

  test("flags unknown identifiers and slot overflows accurately", () => {
    const bad = `---
readout: true
theme: nonexistent-theme
---
@layout: single
## Test Title

\`\`\`chart:unknown-chart
foo: 1
\`\`\`

+++

Extra slot content
`;
    const diags = validateReadout(parseReadout(bad));
    const codes = diags.map((d) => d.code);
    expect(codes).toContain("UNKNOWN_THEME");
    expect(codes).toContain("SLOT_COUNT_OVERFLOW");
    expect(codes).toContain("UNKNOWN_CHART");
  });

  test("supports dynamic extension registration and reference export", () => {
    BlockRegistry.register({
      id: "custom-note",
      summary: "Custom test block",
      example: "text: hello",
      renderHtml: (d) => `<div class="custom">${d.text}</div>`,
    });
    const ref = renderComponentReference();
    expect(ref).toContain("block:custom-note");
  });

  test("every registered example is valid against its own schema", () => {
    const wrap = (prefix: string, id: string, body: string) =>
      `---\nreadout: true\n---\n@layout: single\n\n## Example\n\n\`\`\`${prefix}:${id}\n${body}\n\`\`\`\n`;
    for (const b of BlockRegistry.list().filter((x) => x.fields)) {
      const errs = validateReadout(parseReadout(wrap("block", b.id, b.example))).filter((d) => d.severity === "ERROR");
      expect({ id: b.id, errs }).toEqual({ id: b.id, errs: [] });
    }
    for (const c of ChartRegistry.list().filter((x) => x.fields)) {
      const errs = validateReadout(parseReadout(wrap("chart", c.id, c.example))).filter((d) => d.severity === "ERROR");
      expect({ id: c.id, errs }).toEqual({ id: c.id, errs: [] });
    }
  });

  test("every built-in block and chart declares a field schema", () => {
    parseReadout(SAMPLE_READOUT);
    const missing = [...BlockRegistry.list(), ...ChartRegistry.list()]
      .filter((s) => s.id !== "custom-note" && !s.fields)
      .map((s) => s.id);
    expect(missing).toEqual([]);
  });

  test("flags unknown fields, wrong field kinds, and unknown directives", () => {
    const bad = `---\nreadout: true\n---\n@layout: single\n@foo: bar\n\n## T\n\n\`\`\`block:kv\nrows: 3\ncolour: red\n\`\`\`\n`;
    const codes = validateReadout(parseReadout(bad)).map((d) => d.code);
    expect(codes).toContain("UNKNOWN_DIRECTIVE");
    expect(codes).toContain("UNKNOWN_FIELD");
    expect(codes).toContain("FIELD_TYPE");
  });

  test("fitPages and measurePages are self-contained so Doctor and exports can serialize them", () => {
    const fnMeasure = new Function(`return (${measurePages.toString()});`)();
    expect(fnMeasure({ querySelectorAll: () => [] })).toEqual([]);
    const fnFit = new Function(`return (${fitPages.toString()});`)();
    expect(fnFit({ querySelectorAll: () => [] })).toEqual([]);
  });

  test("export inlines Plotly or uses the pinned CDN; nothing else touches the network", () => {
    const compiled = compileReadout(parseReadout(SAMPLE_READOUT));
    const inline = buildStandaloneHtml("t", compiled, "", { inline: "/*PLOTLY-SRC*/ var x = '</script>';" });
    expect(inline).toContain("/*PLOTLY-SRC*/");
    expect(inline).not.toContain("var x = '</script>'");
    expect(inline).not.toContain("cdn.plot.ly");
    const cdn = buildStandaloneHtml("t", compiled, "", { cdn: true });
    expect(cdn).toContain(`src="https://cdn.jsdelivr.net/npm/plotly.js-dist-min@2.35.2/plotly.min.js"`);
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]
      );
    const allowed = new Set(["src/core/build-info.ts"]);
    for (const f of [...files("src"), ...files("cli")].filter((f) => !allowed.has(f))) {
      expect({ f, cdn: readFileSync(f, "utf8").includes("cdn.plot.ly") }).toEqual({ f, cdn: false });
    }
  });

  test("docs/plugin.md documents every diagnostic code", () => {
    const doc = readFileSync("docs/plugin.md", "utf8");
    const sources = ["src/core/parser.ts", "src/core/limits.ts", "src/obsidian/view.ts", "cli/doctor.ts"];
    const codes = new Set<string>();
    for (const f of sources) {
      for (const m of readFileSync(f, "utf8").matchAll(/(?:code: |err\()"([A-Z][A-Z0-9_]+)"/g)) codes.add(m[1]);
    }
    const undocumented = [...codes].filter((c) => !doc.includes(`\`${c}\``));
    expect(undocumented).toEqual([]);
    expect(codes.size).toBeGreaterThan(20);
  });

  test("compiles section, callout, image, bar, scatter (with OLS), heatmap, and grouped table headers", () => {
    const md = `---
readout: true
---

\`\`\`block:section
number: PART 01
title: Valuation & Positioning
subtitle: Peer multiples vs growth
points:
  - [01, Scatter regression]
  - [02, Sensitivity grid]
\`\`\`

---

@layout: split-50-50
@source: Bloomberg & Filings

## Peers trade closely along the growth-multiple regression line

\`\`\`chart:scatter
title: EV/EBITDA vs Growth
trendline: true
points:
  - { label: Peer A, x: 10, y: 12, tone: em }
  - { label: Peer B, x: 20, y: 18, tone: pos }
  - { label: Peer C, x: 30, y: 24 }
\`\`\`

\`\`\`block:callout
tag: Key Takeaway
tone: pos
body: Strong R² confirms multiple expansion tracks top-line acceleration.
source: "[[Peer Model]]"
\`\`\`

+++

| | [span:2] Actual | [span:2] Forecast |
| Metric | 24A | 25A | 26E | 27E |
| :--- | ---: | ---: | ---: | ---: |
| Revenue ($B) | 10.2 | 13.5 | 18.1 | 24.0 |
| [muted] YoY % | +22% | +32% | +34% | +33% |

\`\`\`block:image
title: Architecture Diagram
src: "05 Obsidian/Attachment/arch.png"
caption: System overview
\`\`\`

---

@layout: split-50-50
@source: Company Model

## Grouped bars and heatmap compile cleanly

\`\`\`chart:bar
title: Revenue by Region
x: [25A, 26E]
series:
  - { name: US, y: [12, 16] }
  - { name: EMEA, y: [8, 10] }
\`\`\`

+++

\`\`\`chart:heatmap
title: DCF Matrix
x: ["2%", "3%"]
y: ["8%", "9%"]
z:
  - [210, 240]
  - [180, 200]
valFmt: "\${:.0f}"
\`\`\`
`;
    const ast = parseReadout(md);
    expect(ast.pages[0].layoutId).toBe("section");
    const compiled = compileReadout(ast);
    expect(compiled.diagnostics).toEqual([]);
    expect(compiled.charts.length).toBe(3);

    // Scatter chart with sibling callout in slot 1 gets auto-reduced height (< full 460 - 28 = 432)
    const scatter = compiled.charts[0];
    expect(scatter.spec.heightPx).toBeLessThan(400);
    expect(scatter.spec.data.some((tr) => String(tr.name || "").startsWith("OLS (R²=1.00)"))).toBe(true);
    expect(scatter.spec.layout.annotations.some((a: any) => String(a.text || "").includes("OLS R² = 1.00"))).toBe(true);

    // Outline metadata & single-page capture HTML
    expect(compiled.outline.map((o) => `${o.label}:${o.isSection ? "sec" : "pg"}:${o.title}`)).toEqual([
      "P1:sec:Valuation & Positioning",
      "P2:pg:Peers trade closely along the growth-multiple regression line",
      "P3:pg:Grouped bars and heatmap compile cleanly",
    ]);
    const capHtml = buildStandaloneHtml("demo", compiled, "", { inline: "/*P*/" }, { capturePageIndex: 1 });
    const chromelessHtml = buildStandaloneHtml("demo", compiled, "", { cdn: true }, { chromeless: true });
    expect(chromelessHtml).not.toContain("ro-toolbar");
    expect(chromelessHtml).not.toContain("ro-outline");
    expect(chromelessHtml).toContain("overflow: visible");
    expect(chromelessHtml).toContain("cdn.jsdelivr.net/npm/plotly.js-dist-min@");
    expect(chromelessHtml).toContain("fitPages(stage)");
    expect(capHtml).toContain("window.__ready = true");
    const p2ChartId = compiled.charts.find((c) => c.pageLabel === "P2")!.domId;
    const p3ChartId = compiled.charts.find((c) => c.pageLabel === "P3")!.domId;
    expect(capHtml).toContain(p2ChartId);
    expect(capHtml).not.toContain(p3ChartId);

    // Table super-header and muted row render properly
    expect(compiled.pagesHtml[1]).toContain('colspan="2"');
    expect(compiled.pagesHtml[1]).toContain("row-superhead");
    expect(compiled.pagesHtml[1]).toContain("row-muted");
    expect(compiled.pagesHtml[1]).toContain('data-ro-src="05 Obsidian/Attachment/arch.png"');
  });

  test("supports new prose primitives, label-first metrics, table modifiers, chart notes, dual-axis separation, and neutral defaults", () => {
    const md = `---
readout: true
---

\`\`\`block:cover
title: Clean Text Cover
subtitle: No KPI strip required
summary: Opening paragraph explaining the analytical question directly.
\`\`\`

---

@layout: text-2col
@takeaway[neg]: Margin contraction reflects temporary mix shift rather than pricing pressure.
@source: [[Report|Primary Filing]] | As of Q3

## Text-first layout with analysis, Q&A, and table modifiers

\`\`\`block:analysis
title: Key Drivers
items:
  - head: Cloud mix shift
    body: Revenue rose [num:+22%] YoY while AI capex lifted depreciation.
\`\`\`

\`\`\`block:pillar
title: Narrative Pillar
body: Free text without requiring a standalone KPI card.
\`\`\`

+++

\`\`\`block:qa
title: Call Q&A
items:
  - who: Analyst
    q: Capex cadence for FY27?
    a: Front-loaded in H1, moderating in H2.
    note: Consistent with supplier orderbook.
\`\`\`

| [w:30% wrap] Segment | [w:20%] Rev | [w:50% wrap] Commentary |
| :--- | ---: | :--- |
| Cloud | $12.4B | Accelerated on GPU demand |
^ Figures unaudited.

---

@layout: split-50-50

## Dual-axis band separation, chart notes, and label-first KPIs

\`\`\`chart:dual-axis
title: Revenue & Margin
x: [Q1, Q2, Q3, Q4]
bars:
  - { name: Revenue, y: [100, 115, 130, 145] }
line: { name: Margin, y: [18, 20, 19, 22] }
notes:
  - { x: Q3, y: 130, text: "Peak promo", ay: -28 }
\`\`\`

+++

\`\`\`block:kpis
cols: 2
items:
  - { label: Revenue Growth, value: "+22%", delta: "+4pp QoQ", tone: pos }
  - ["$14.5", Legacy Tuple Label, em]
\`\`\`

---

Slot 1
+++
Slot 2
+++
Slot 3
+++
Slot 4
`;

    const ast = parseReadout(md);
    // 4-slot default layout is bento-2x2 (not pillars-4)
    expect(ast.pages[3].layoutId).toBe("bento-2x2");
    // Wikilink pipe in @source is preserved
    expect(ast.pages[1].sourceLeft).toBe("[[Report|Primary Filing]]");
    expect(ast.pages[1].sourceRight).toBe("As of Q3");
    // No injected Chinese default tag on @takeaway[neg]
    expect(ast.pages[1].takeaway?.tag).toBe("");

    const compiled = compileReadout(ast);
    expect(compiled.diagnostics).toEqual([]);

    // Cover without kpis renders summary and no empty kpis grid
    expect(compiled.pagesHtml[0]).toContain("ro-cover-summary");
    expect(compiled.pagesHtml[0]).not.toContain("ro-cover-kpis");

    // Text primitives, inline [num:...], table wrap/width/footnote, no injected Chinese "资料来源：" or "风险 / 瓶颈"
    const p2 = compiled.pagesHtml[1];
    expect(p2).toContain("ro-layout-text-2col");
    expect(p2).toContain("ro-analysis-item");
    expect(p2).toContain("ro-num");
    expect(p2).toContain("ro-pillar-body");
    expect(p2).not.toContain("ro-bigval");
    expect(p2).toContain("ro-qa-who");
    expect(p2).toContain("ro-table is-fixed");
    expect(p2).toContain('data-ro-w="30"');
    expect(p2).toContain("col-wrap");
    expect(p2).toContain("ro-table-note");
    expect(p2).not.toContain("资料来源：");
    expect(p2).not.toContain("ro-sowhat-tag");

    // Label-first KPIs render label before value for both object and legacy tuple formats
    const p3 = compiled.pagesHtml[2];
    expect(p3.indexOf("Revenue Growth")).toBeLessThan(p3.indexOf("+22%"));
    expect(p3.indexOf("Legacy Tuple Label")).toBeLessThan(p3.indexOf("$14.5"));

    // Dual-axis upper/lower band separation & chart notes annotation
    const dual = compiled.charts[0].spec;
    expect(dual.layout.yaxis.range[1]).toBeGreaterThan(145 * 1.8);
    expect(dual.layout.yaxis2.range[0]).toBeLessThan(18);
    expect(dual.layout.annotations.some((a: any) => a.text === "Peak promo")).toBe(true);

    // Generated reference has schemas and slot capacities, and no fenced YAML example blocks
    const ref = renderComponentReference();
    expect(ref).toContain("text-2col");
    expect(ref).toContain("block:analysis");
    expect(ref).toContain("block:qa");
    expect(ref).toContain("Capacity");
    expect(ref).not.toContain("```yaml");
  });

  test("generateShowcaseReadout covers every registered layout, block, and chart with zero diagnostics in light and dark themes", () => {
    const mdLight = generateShowcaseReadout({ theme: "light" });
    const astLight = parseReadout(mdLight);
    const compiledLight = compileReadout(astLight);
    expect(compiledLight.diagnostics).toEqual([]);
    expect(compiledLight.theme.id).toBe("light");

    const compiledDark = compileReadout(astLight, "dark");
    expect(compiledDark.diagnostics).toEqual([]);
    expect(compiledDark.theme.id).toBe("dark");

    for (const id of LayoutRegistry.ids()) {
      expect(mdLight).toContain(`@layout: ${id}`);
    }
    for (const id of BlockRegistry.ids()) {
      expect(mdLight).toContain(`\`\`\`block:${id}`);
    }
    for (const id of ChartRegistry.ids()) {
      expect(mdLight).toContain(`\`\`\`chart:${id}`);
    }
    const legacy = compileReadout(parseReadout(mdLight.replace("chartEngine: echarts", "")));
    expect(legacy.charts.filter(c => c.spec.option)).toHaveLength(1);
    expect(compiledLight.charts.filter(c => c.spec.option).length).toBeGreaterThanOrEqual(11);
    for (const {spec} of compiledLight.charts) {
      if (spec.option) expect(spec.option.series.length).toBeGreaterThan(0);
      else expect(spec.config.typesetMath).toBe(false);
    }
  });

  test("supports minimal cover without chrome while preserving legacy directives and marking deprecated schema fields", () => {
    const minimalMd = `---
readout: true
---

\`\`\`block:cover
title: Minimal Cover
subtitle: Clean text opening
\`\`\`

---

\`\`\`block:cover
date: "2026-11-24"
title: Date-Only Cover
\`\`\`

---

\`\`\`block:section
number: PART 01
title: Clean Section Divider
\`\`\`
`;
    const minCompiled = compileReadout(parseReadout(minimalMd));
    expect(minCompiled.diagnostics).toEqual([]);
    expect(minCompiled.pagesHtml[0]).not.toContain("ro-cover-top");
    expect(minCompiled.pagesHtml[0]).not.toContain("ro-cover-kpis");
    expect(minCompiled.pagesHtml[0]).not.toContain("ro-cover-meta");
    expect(minCompiled.pagesHtml[1]).toContain("ro-cover-top is-quiet");
    expect(minCompiled.pagesHtml[2]).toContain("ro-section-num");
    expect(minCompiled.pagesHtml[2]).not.toContain("ro-section-sub");
    expect(minCompiled.pagesHtml[2]).not.toContain("ro-section-pts");

    const legacyMd = `---
readout: true
---

\`\`\`block:cover
kicker: LEGACY
date: "2026-11-24"
title: Legacy Full Cover
subtitle: Subtitle line
summary: Legacy summary paragraph.
kpis:
  - { label: Margin, value: "42%", tone: pos }
meta:
  - [Author, Team]
\`\`\`

---

@layout: single
@tracker: 01 · Section | Right Note
@subtitle: Legacy subtitle
@takeaway[em|Note]: Legacy takeaway strip.

## Legacy Page Title

\`\`\`block:analysis
title: Legacy Unit
unit: "%"
items:
  - head: Point
    body: Legacy block unit still compiles cleanly.
\`\`\`
`;
    const legCompiled = compileReadout(parseReadout(legacyMd));
    expect(legCompiled.diagnostics).toEqual([]);
    expect(legCompiled.pagesHtml[0]).toContain("ro-cover-top");
    expect(legCompiled.pagesHtml[0]).not.toContain("is-quiet");
    expect(legCompiled.pagesHtml[0]).toContain("ro-cover-summary");
    expect(legCompiled.pagesHtml[0]).toContain("ro-cover-meta");
    expect(legCompiled.pagesHtml[1]).toContain("ro-tracker-r");
    expect(legCompiled.pagesHtml[1]).toContain("ro-subtitle");
    expect(legCompiled.pagesHtml[1]).toContain("ro-sowhat");
    expect(legCompiled.pagesHtml[1]).toContain("ro-exhibit-unit");

    const ref = renderComponentReference();
    const coverSection = ref.slice(ref.indexOf("### `block:cover`"), ref.indexOf("### `block:analysis`"));
    expect(coverSection).toContain("`kicker` *(deprecated)*");
    expect(coverSection).toContain("`summary` *(deprecated)*");
    expect(coverSection).toContain("`meta` *(deprecated)*");
    const sectionDivider = ref.slice(ref.indexOf("### `block:section`"), ref.indexOf("### `block:callout`"));
    expect(sectionDivider).toContain("`subtitle` *(deprecated)*");
    expect(sectionDivider).toContain("`points` *(deprecated)*");
    const analysisSection = ref.slice(ref.indexOf("### `block:analysis`"), ref.indexOf("### `block:qa`"));
    expect(analysisSection).toContain("`unit` *(deprecated)*");
    const chartSection = ref.slice(ref.indexOf("## Charts"));
    expect(chartSection).not.toContain("`unit` *(deprecated)*");
  });

  test("doctor --export-html inlines chart engines by default, supports --cdn, and preserves data-ro-src when inlining images", () => {
    const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
    const { tmpdir } = require("node:os");
    const dir = mkdtempSync(join(tmpdir(), "readout-export-test-"));
    try {
      const pngBytes = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64"
      );
      writeFileSync(join(dir, "tiny.png"), pngBytes);
      const mdPath = join(dir, "sample.md");
      writeFileSync(
        mdPath,
        `---
readout: true
chartEngine: echarts
---

@layout: split-50-50

## Export Verification

\`\`\`chart:bar
title: Revenue
x: [25A, 26E]
series:
  - { name: Total, y: [10, 14] }
\`\`\`

+++

\`\`\`block:image
title: Tiny
src: tiny.png
\`\`\`
`,
        "utf8"
      );

      const defaultOut = join(dir, "default.html");
      const r1 = Bun.spawnSync(["bun", "cli/doctor.ts", mdPath, "--export-html", defaultOut], {
        cwd: process.cwd(),
      });
      expect(r1.exitCode).toBe(0);
      const htmlDefault = readFileSync(defaultOut, "utf8");
      expect(htmlDefault).not.toContain("cdn.jsdelivr.net");
      expect(htmlDefault).toContain('<img src="data:image/png;base64,');
      expect(htmlDefault).toContain('data-ro-src="tiny.png"');

      const cdnOut = join(dir, "cdn.html");
      const r2 = Bun.spawnSync(["bun", "cli/doctor.ts", mdPath, "--export-html", cdnOut, "--cdn"], {
        cwd: process.cwd(),
      });
      expect(r2.exitCode).toBe(0);
      const htmlCdn = readFileSync(cdnOut, "utf8");
      expect(htmlCdn).toContain("cdn.jsdelivr.net/npm/echarts@");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("assigns stable semantic DOM IDs that survive page insertions", () => {
    const basePage = `<!-- @layout: two-col -->
## Cloud CapEx drives demand

\`\`\`block:callout
title: Key Driver
body: Hyperscalers lead spending.
\`\`\`

<!-- @slot -->

\`\`\`chart:bar
title: Revenue Mix
x: [A, B]
series:
  - { name: Rev, values: [10, 20] }
\`\`\`
`;
    const v1 = compileReadout(parseReadout(`---\nreadout: true\n---\n\n${basePage}`));
    const v2 = compileReadout(parseReadout(`---\nreadout: true\n---\n\n<!-- @layout: single -->\n## Inserted Background Page\n\nIntro text.\n\n---\n\n${basePage}`));
    const extractIds = (html: string) => Array.from(html.matchAll(/\bid="([^"]+)"/g)).map((m) => m[1]);
    expect(extractIds(v2.pagesHtml[1])).toEqual(extractIds(v1.pagesHtml[0]));
    expect(v2.charts[0].domId).toBe(v1.charts[0].domId);
  });

  test("preserves explicit @id and block/chart id across title renames and page shifts with zero diagnostics", () => {
    const v1 = compileReadout(parseReadout(`---
readout: true
---

@id: capex-demand
@layout: split-50-50
## Original Page Title

\`\`\`block:callout
id: key-driver
title: Original Callout
body: Body v1.
\`\`\`

+++

\`\`\`chart:bar
id: rev-mix
title: Original Chart
x: [A, B]
series:
  - { name: Rev, values: [10, 20] }
\`\`\`
`));
    const v2 = compileReadout(parseReadout(`---
readout: true
---

@id: intro-bg
## Inserted Background

Intro.

---

@id: capex-demand
@layout: split-50-50
## Completely Renamed Page Title

\`\`\`block:callout
id: key-driver
title: Renamed Callout
body: Body v2.
\`\`\`

+++

\`\`\`chart:bar
id: rev-mix
title: Renamed Chart
x: [A, B]
series:
  - { name: Rev, values: [30, 40] }
\`\`\`
`));
    expect(v1.diagnostics.filter((d) => d.severity === "ERROR")).toEqual([]);
    expect(v2.diagnostics.filter((d) => d.severity === "ERROR")).toEqual([]);
    expect(v1.pagesHtml[0]).toContain('id="ro-p-capex-demand"');
    expect(v2.pagesHtml[1]).toContain('id="ro-p-capex-demand"');
    expect(v1.pagesHtml[0]).toContain('id="ro-b-key-driver"');
    expect(v2.pagesHtml[1]).toContain('id="ro-b-key-driver"');
    expect(v1.charts[0].domId).toBe("ro-c-rev-mix");
    expect(v2.charts[0].domId).toBe("ro-c-rev-mix");
  });
});
