---
name: readout
description: Render and validate fixed-canvas (1280×720) Readout pages in Obsidian (`readout: true`) from a pure-text DSL (`@layout`, `block:<id>`, `chart:<id>`, Markdown, YAML) using the `readout` plugin and bundled Doctor.
---

# Readout (`readout`)

Readout is a Markdown-to-pages rendering tool for Obsidian (1280×720 fixed canvas, native bundled Plotly charts, pure-text DSL). It handles layout, typography, charts, export, and objective render QA — it prescribes no storyline, density, or writing style.

## References

- [references/dsl.md](references/dsl.md) — Complete DSL syntax, slot capacities, and every theme, layout, block, and chart schema. Authoritative for what the plugin accepts.
- [references/plugin.md](references/plugin.md) — Plugin view, settings, export, Doctor options, and diagnostic codes.

## Validation

Run the bundled Doctor after writing or editing a Readout note and resolve any `ERROR`:

```bash
"$HOME/Harbor Drive/07 Codex/skills/readout/scripts/doctor" "<ABSOLUTE_READOUT_PATH>"
```

- The Doctor checks render integrity only (DSL syntax, live layout overflow after auto-fit, chart label/legend collisions, missing vault images, minimum legibility).
- Optional visual inspection: add `--screenshots /tmp/readout_qa`, inspect the PNGs, then remove `/tmp/readout_qa`.
- Live layout checks require Obsidian running with the `readout` plugin enabled (`--static-only` skips the live check explicitly).
- Headless HTML export (e.g. for Raft Artifacts): pass `--export-html <out.html>` (chromeless + natural scroll + CDN Plotly by default; add `--with-toolbar` to keep the toolbar/outline).
