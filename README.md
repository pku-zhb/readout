# IB Deck (`ib-deck`)

Declarative, registry-driven institutional presentation plugin for Obsidian. Designed so agents author pure-text identifiers (`theme`, `@layout`, `block:<id>`, `chart:<id>`) + YAML/Markdown data with zero HTML, CSS, or `<iframe srcdoc>` boilerplate.

## Architecture

- **`ThemeRegistry` (`src/core/themes.ts`)**: Synchronizes slide CSS custom properties and Plotly chart palettes (`gs-light`, `ms-editorial`, `dark-boardroom`, plus JSON packs in `05 Obsidian/slides/themes/*.json`).
- **`LayoutRegistry` (`src/core/layouts.ts`)**: Maps `@layout: <id>` and `+++` slot dividers to CSS grids and injects exact pixel slot budgets (`widthPx × heightPx`) into child chart compilers.
- **`BlockRegistry` (`src/core/blocks.ts`)**: Compiles pure-YAML blocks (`cover`, `pillar`, `kpis`, `kv`, `flow`, `barlist`, `catbar`, `matrix`, `vs`, `signposts`).
- **`ChartRegistry` (`src/core/charts.ts`)**: Compiles pure-YAML specs (`waterfall`, `stacked-combo`, `dual-axis`, `football-field`, `scenario-fan`, `hbar`, `line`, `plotly`) into in-process Plotly charts.
- **Isomorphic Doctor (`cli/doctor.ts`)**: Validates AST/YAML schemas in <20ms and runs live `1280×720` Shadow-DOM overflow & SVG collision checks via `obsidian-safe eval`.

## Commands

```bash
bun run check                      # Build main.js + run unit tests + syntax check
bun cli/doctor.ts <deck.md>        # Validate a deck (static + live Obsidian DOM)
bun cli/doctor.ts --catalog        # Export registered themes, layouts, blocks, and charts
```
