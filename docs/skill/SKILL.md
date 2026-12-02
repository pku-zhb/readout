---
name: readout
description: "Render, export, and validate fixed-canvas (1280×720) Readout pages (`readout: true`) from a pure-text DSL (`@layout`, `block:<id>`, `chart:<id>`, Markdown, YAML) using the standalone Readout CLI and bundled Doctor."
---

# Readout (`readout`)

Readout is a standalone Markdown-to-pages rendering tool (1280×720 fixed canvas, Apache ECharts default with Mint Island palette, pure-text DSL). It handles layout, typography, charts, HTML export, and objective render QA — it prescribes no storyline, density, or writing style. Obsidian is supported only as an optional desktop viewing surface.

## References

- [references/dsl.md](references/dsl.md) — Complete DSL syntax, slot capacities, and every theme, layout, block, and chart schema. Authoritative for what Readout accepts.
- [references/plugin.md](references/plugin.md) — CLI Doctor options, HTML export modes, themes, diagnostic codes, and optional Obsidian plugin usage.

## Validation & Export

Run the bundled Doctor from this skill directory after writing or editing a Readout note and resolve any `ERROR`:

```bash
"<SKILL_DIR>/scripts/doctor" "<ABSOLUTE_READOUT_PATH>"
```

- The Doctor checks render integrity only (DSL syntax, live layout overflow/auto-continuation splits as `ERROR`, chart label/legend collisions, missing local images, minimum legibility).
- Keep page chrome strictly minimal: content page headers are `## <title>` only, section dividers are `number` + `title` only, covers are `title` (+ optional `date` / `kpis`). Legacy page chrome (`@tracker`, `@subtitle`, `@takeaway`, `pillars-3`, `pillars-4`, `block:pillar`) is removed and rejected by Doctor. `@source:` is left-side attribution only—the legacy right-side `| <note>` footer slot is **deprecated and silently ignored** at render time (right footer renders the page number only; do not write `| <note>`).
- Optional visual inspection: add `--screenshots /tmp/readout_qa`, inspect the PNGs, then remove `/tmp/readout_qa`.
- Live layout checks run in a headless Chrome/Chromium browser with bundled ECharts (`--static-only` skips the live check explicitly).
- Headless HTML export: pass `--export-html <out.html>` (chromeless, natural scroll, writes sibling `assets/echarts.min.js` by default for fast web/embedded loading; pass `--inline` for a single offline HTML file, `--cdn` for pinned jsDelivr URLs, or `--with-toolbar` to keep the toolbar/outline).

## Chart engines

All ten semantic chart types use **Apache ECharts** with the Mint Island (`薄荷海岛`) palette by default — no `chartEngine` field is required. Use `chart:echarts` with a declarative `option` for custom native charts. Legacy `chart:plotly` fences or explicit `chartEngine: plotly` remain opt-in only.

## Stable IDs

Give every page a stable `@id: <slug>` directive (and key `block:` / `chart:` items an optional `id: <slug>` field) when authoring a Readout, and keep those IDs unchanged across revisions. This keeps external comments, annotations, and deep links anchored even if page titles change or pages are inserted/reordered.
