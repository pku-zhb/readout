import { describe, expect, test } from "bun:test";
import { compileDeck } from "../src/core/compiler";
import { parseDeck, validateDeck } from "../src/core/parser";
import { BlockRegistry, ChartRegistry, exportCatalogMarkdown, LayoutRegistry, ThemeRegistry } from "../src/core/registries";

const SAMPLE_DECK = `---
deck: true
theme: gs-light
Author: test@agy
---

@layout: cover

\`\`\`block:cover
kicker: SECTOR DEEP DIVE
date: 2026-11-19
title: Global AI Compute & Memory Deck
subtitle: Registry-driven pure-text presentation engine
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

describe("IB Deck Core Compiler & Registries", () => {
  test("registers built-in themes, layouts, blocks, and charts", () => {
    parseDeck(SAMPLE_DECK);
    expect(ThemeRegistry.ids()).toContain("gs-light");
    expect(ThemeRegistry.ids()).toContain("dark-boardroom");
    expect(LayoutRegistry.ids()).toContain("asym-flow");
    expect(BlockRegistry.ids()).toContain("flow");
    expect(BlockRegistry.ids()).toContain("matrix");
    expect(ChartRegistry.ids()).toContain("waterfall");
    expect(ChartRegistry.ids()).toContain("football-field");
    expect(ChartRegistry.ids()).toContain("scenario-fan");
  });

  test("parses and compiles pure-text deck with zero diagnostics and preserves $ currency", () => {
    const ast = parseDeck(SAMPLE_DECK);
    expect(ast.isDeck).toBe(true);
    expect(ast.slides.length).toBe(3);

    const compiled = compileDeck(ast);
    expect(compiled.diagnostics).toEqual([]);
    expect(compiled.charts.length).toBe(2);

    // Ensure multiple `$` currency signs on P3 table are preserved literally without math corruption
    expect(compiled.slidesHtml[2]).toContain("$14.5/GB");
    expect(compiled.slidesHtml[2]).toContain("$18.2/GB");
    expect(compiled.slidesHtml[2]).toContain("&lt;5% variance");
    expect(compiled.slidesHtml[2]).toContain("ibd-pill is-pos");
    expect(compiled.slidesHtml[0]).toContain("ibd-wikilink");
  });

  test("switches chart palette automatically when theme changes to dark-boardroom", () => {
    const ast = parseDeck(SAMPLE_DECK);
    const light = compileDeck(ast, "gs-light");
    const dark = compileDeck(ast, "dark-boardroom");
    expect(light.charts[0].spec.layout.plot_bgcolor).toBe("#FFFFFF");
    expect(dark.charts[0].spec.layout.plot_bgcolor).toBe("#111C2E");
  });

  test("flags unknown identifiers and slot overflows accurately", () => {
    const bad = `---
deck: true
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
    const diags = validateDeck(parseDeck(bad));
    const codes = diags.map((d) => d.code);
    expect(codes).toContain("UNKNOWN_THEME");
    expect(codes).toContain("SLOT_COUNT_OVERFLOW");
    expect(codes).toContain("UNKNOWN_CHART");
  });

  test("supports dynamic extension registration and catalog export", () => {
    BlockRegistry.register({
      id: "custom-note",
      summary: "Custom test block",
      example: "text: hello",
      renderHtml: (d) => `<div class="custom">${d.text}</div>`,
    });
    const catalog = exportCatalogMarkdown();
    expect(catalog).toContain("block:custom-note");
  });
});
