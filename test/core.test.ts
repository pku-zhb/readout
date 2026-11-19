import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { compileReadout } from "../src/core/compiler";
import { measurePages } from "../src/core/limits";
import { parseReadout, validateReadout } from "../src/core/parser";
import { renderComponentReference } from "../src/core/reference";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "../src/core/registries";
import { lintStyle } from "../src/core/style";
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
  test("registers built-in themes, layouts, blocks, and charts", () => {
    parseReadout(SAMPLE_READOUT);
    expect(ThemeRegistry.ids()).toContain("gs-light");
    expect(ThemeRegistry.ids()).toContain("dark-boardroom");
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

  test("switches chart palette automatically when theme changes to dark-boardroom", () => {
    const ast = parseReadout(SAMPLE_READOUT);
    const light = compileReadout(ast, "gs-light");
    const dark = compileReadout(ast, "dark-boardroom");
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

  test("style rules are opt-in warnings, separate from syntax validation", () => {
    const readout = parseReadout(`---\nreadout: true\n---\n@layout: single\n\n- 这是一条非常非常非常非常非常非常非常非常非常非常长的要点，用来测试宽度限制是否生效\n`);
    expect(validateReadout(readout).map((d) => d.code)).toEqual([]);
    const codes = lintStyle(readout, { requireActionTitle: true, maxBulletWidth: 20, bannedPhrases: ["测试"] }).map((d) => d.code);
    expect(codes).toContain("STYLE_MISSING_TITLE");
    expect(codes).toContain("STYLE_BULLET_TOO_LONG");
    expect(codes).toContain("STYLE_BANNED_PHRASE");
  });

  test("measurePages is self-contained so Doctor can serialize it", () => {
    const fn = new Function(`return (${measurePages.toString()});`)();
    expect(fn({ querySelectorAll: () => [] })).toEqual([]);
  });

  test("export inlines Plotly or uses the pinned CDN; nothing else touches the network", () => {
    const compiled = compileReadout(parseReadout(SAMPLE_READOUT));
    const inline = buildStandaloneHtml("t", compiled, "", { inline: "/*PLOTLY-SRC*/ var x = '</script>';" });
    expect(inline).toContain("/*PLOTLY-SRC*/");
    expect(inline).not.toContain("var x = '</script>'");
    expect(inline).not.toContain("cdn.plot.ly");
    const cdn = buildStandaloneHtml("t", compiled, "", { cdn: true });
    expect(cdn).toContain(`src="https://cdn.plot.ly/plotly-2.35.2.min.js"`);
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
    const sources = ["src/core/parser.ts", "src/core/limits.ts", "src/core/style.ts", "src/obsidian/view.ts", "cli/doctor.ts"];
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
    expect(capHtml).toContain("window.__ready = true");
    expect(capHtml).toContain("ro-plot-1-0-0");
    expect(capHtml).not.toContain("ro-plot-2-0-0");

    // Table super-header and muted row render properly
    expect(compiled.pagesHtml[1]).toContain('colspan="2"');
    expect(compiled.pagesHtml[1]).toContain("row-superhead");
    expect(compiled.pagesHtml[1]).toContain("row-muted");
    expect(compiled.pagesHtml[1]).toContain('data-ro-src="05 Obsidian/Attachment/arch.png"');

    // requireSource style check flags content pages missing @source, skips chromeless section
    const noSrc = parseReadout(`---\nreadout: true\n---\n\`\`\`block:section\ntitle: Part 1\n\`\`\`\n---\n@layout: single\n## Missing source page\n- Bullet\n`);
    const styleDiags = lintStyle(noSrc, { requireActionTitle: true, requireSource: true });
    expect(styleDiags.map((d) => `${d.location}:${d.code}`)).toEqual(["P2 (L8):STYLE_MISSING_SOURCE"]);
  });
});
