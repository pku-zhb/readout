# IB Deck (`ib-deck`)

Obsidian plugin that renders `deck: true` notes as 1280×720 institutional slide decks from a pure-text DSL (`@layout`, `block:<id>`, `chart:<id>` + YAML). Ships with a CLI Doctor and the strict docs used by the `obsidian-slides` agent skill.

## Layout

- `src/core/` — parser, validator, compiler, registries (themes, layouts, blocks, charts with field schemas), style rules, overflow measurement. Shared by plugin and Doctor.
- `src/obsidian/` — view, bundled Plotly loader, HTML exporter.
- `cli/doctor.ts` — Doctor (syntax, optional style rules, live layout check inside Obsidian).
- `docs/plugin.md`, `docs/dsl-syntax.md` — strict manuals; `dsl.md` is completed with a reference generated from the registries.

## Commands

```bash
bun run build     # main.js, plotly.min.js, dist/skill/{scripts/doctor.js, references/*.md}
bun run check     # build + tests + smoke checks
bun run deploy    # deploy pushed HEAD: release snapshot, vault plugin, skill Doctor + references
bun cli/doctor.ts <deck.md> [--static-only] [--screenshots <dir>] [--json] [--reference]
```

Plotly 2.35.2 is bundled (`plotly.js-dist-min`); the view, PDF print, and Doctor never touch the network. HTML exports reference the pinned CDN unless the "embed Plotly" setting is on. See `docs/plugin.md` for deploy, rollback, and all diagnostic codes.
