---
name: readout
description: "Render and validate fixed-canvas (1280×720) Readout pages in Obsidian (`readout: true`) from a pure-text DSL (`@layout`, `block:<id>`, `chart:<id>`, Markdown, YAML) using the `readout` plugin and bundled Doctor."
---

# Readout (`readout`)

Readout is a Markdown-to-pages rendering tool for Obsidian (1280×720 fixed canvas, bundled ECharts and Plotly charts, pure-text DSL). It handles layout, typography, charts, export, and objective render QA — it prescribes no storyline, density, or writing style.

## References

- [references/dsl.md](references/dsl.md) — Complete DSL syntax, slot capacities, and every theme, layout, block, and chart schema. Authoritative for what the plugin accepts.
- [references/plugin.md](references/plugin.md) — Plugin view, settings, export, Doctor options, and diagnostic codes.

## Validation

Run the bundled Doctor after writing or editing a Readout note and resolve any `ERROR`:

```bash
"$HOME/Harbor Drive/07 Codex/skills/readout/scripts/doctor" "<ABSOLUTE_READOUT_PATH>"
```

- The Doctor checks render integrity only (DSL syntax, live layout overflow/auto-continuation splits as `ERROR`, chart label/legend collisions, missing vault images, minimum legibility).
- Omit deprecated page chrome (`@tracker`, `@subtitle`, `@takeaway`, `block:cover` `kicker`/`summary`/`meta`, `block:section` `subtitle`/`points`, and non-chart `unit`) in new notes — a content page header is just `## <title>`, and a section divider is just `number` + `title`.
- Avoid `pillars-3` (poor vertical space efficiency; prefer `asym-flow`, `hero-top`, or `split-56-44`).
- Optional visual inspection: add `--screenshots /tmp/readout_qa`, inspect the PNGs, then remove `/tmp/readout_qa`.
- Live layout checks run in a headless Chrome/Chromium browser with bundled ECharts/Plotly (`--static-only` skips the live check explicitly).
- Headless HTML export: pass `--export-html <out.html>` (chromeless, natural scroll, inlined chart engines by default; add `--cdn` to load engines from pinned jsDelivr URLs, or `--with-toolbar` to keep the toolbar/outline).

## Chart engines

Set `chartEngine: echarts` alongside `readout: true` in new notes. All ten semantic chart types use the Readout research palette in this mode. Notes without the field retain their historical Plotly geometry. Use `chart:echarts` with a declarative `option` for native charts; `chart:plotly` and plain `plotly` fences always use Plotly. Both engines may appear on the same page. HTML exports inline only the engines used by default; pass `--cdn` to load them from pinned jsDelivr URLs instead.

## Stable IDs (Raft comments)

Give every page a stable `@id: <slug>` directive (and key `block:` / `chart:` items an optional `id: <slug>` field) when authoring a Readout, and keep those IDs unchanged across revisions. This keeps Raft Artifact comments anchored even if page titles change or pages are inserted/reordered.
