# Readout (`readout`)

An agent-to-human reading interface in Obsidian: renders `readout: true` notes written in a strict pure-text DSL (`@layout`, `block:<id>`, `chart:<id>` + YAML) as 1280×720 structured pages. Ships with a CLI Doctor and the generated references used by the `readout` agent skill.

## Philosophy

Long-form Markdown is easy for agents to generate and exhausting for humans to read. Readout exists as a structured output interface that replaces sprawling prose with scannable, conclusion-first pages:

- **Agent is the author; human is the reader.** The human does not learn the DSL, hand-edit pages, or deliver live speeches from them.
- **Constraints are a forcing function.** A fixed 1280×720 canvas, action-title headings, typed visual blocks, native charts, and an automated layout Doctor force the agent to distill conclusions, back every claim with structured evidence, and cut filler.
- **Built for reading and verification.** Continuous scroll reading, scannable conclusions, source attribution, and Obsidian links back to primary material matter more than authoring ergonomics.

### Non-Goals

- Human authoring UX (split-pane DSL editors, visual drag-and-drop, cursor-synced editing).
- Live-presentation / speaker tooling (speaker notes, presenter consoles, animations).
- Heavy BI or office-suite features (live external data pipelines, `.pptx` round-tripping).

## Layout

- `src/core/` — parser, validator, compiler, registries (themes, layouts, blocks, charts with field schemas), style rules, overflow measurement. Shared by plugin and Doctor.
- `src/obsidian/` — reading view, bundled Plotly loader, HTML/PDF exporter, plugin settings.
- `cli/doctor.ts` — Doctor (syntax, optional style rules, live layout check inside Obsidian).
- `docs/plugin.md`, `docs/dsl-syntax.md` — strict manuals; `dsl.md` is completed with a reference generated from the registries.

## Commands

```bash
bun run build     # main.js, plotly.min.js, dist/skill/{scripts/doctor.js, references/*.md}
bun run check     # build + tests + smoke checks
bun run deploy    # deploy pushed HEAD: release snapshot, vault plugin, skill Doctor + references
bun cli/doctor.ts <readout.md> [--static-only] [--screenshots <dir>] [--json] [--reference]
```

Plotly 2.35.2 is bundled (`plotly.js-dist-min`); the view, PDF print, and Doctor never touch the network. HTML exports reference the pinned CDN unless the "embed Plotly" setting is on. See `docs/plugin.md` for deploy, rollback, and all diagnostic codes.

## Known Issues & Backlog

**Next (Reader UX):**
- Collapsible left Action-Title outline sidebar (`P01..Pn`) for 10-second scanning and direct page jump.
- Native Obsidian hover preview (`hover-link`) on `[[wikilinks]]` for in-place source verification.
- In-view `Cmd+F` text search and one-click copy current page as PNG.
- Quieter reading toolbar (collapse author-facing diagnostics when passing).

**Backend Stability Backlog (fix when hit):**
- Replace the `window.open` + 900ms `setTimeout` PDF print flow with deterministic Electron `webContents.printToPDF()` waiting for `window.__ready`.
- Call `Plotly.purge()` before re-rendering, debounce/serialize concurrent `renderReadout()` calls, and preserve scroll position across live reloads.
- Pass large live-probe payloads to `obsidian-safe eval` via a temp JSON file instead of inline CLI `code=...` arguments to avoid `ARG_MAX` on 25+ page Readouts.
- Sync toolbar active button state when exiting single-page view via `Esc`; HTML-escape diagnostics inside `drawerEl`.
