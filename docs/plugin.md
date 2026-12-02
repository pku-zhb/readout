# Readout — CLI, Doctor, and Optional Obsidian Plugin Manual

Reference for the standalone `readout` CLI renderer, headless Doctor, HTML exporter, and optional Obsidian desktop plugin.

## 1. Components

| Part | Where it runs | Role |
| :--- | :--- | :--- |
| Doctor & Exporter | `bun`, via `cli/doctor.ts` or bundled `scripts/doctor` | Validates DSL syntax, live layout, legibility, and chart collisions in headless Chrome; exports standalone HTML + sibling `assets/echarts.min.js` |
| Bundled Engines | `assets/{echarts,plotly}.min.js` | Local chart engines bundled for zero-network validation and HTML export |
| References | `references/` (`docs/`) | This manual (`plugin.md`) and the DSL syntax & registry schema (`dsl.md`) |
| Optional Obsidian Plugin | Obsidian desktop (`main.js`, `manifest.json`, `styles.css`) | Optional live reading view, outline sidebar, continuous/single-page toggle, and in-app HTML/PDF/PNG export for `readout: true` notes |

Doctor, bundled engines, `SKILL.md`, and references are built from one `readout` commit and deployed together.

## 2. Install, Versions, Rollback

- Source: GitHub `pku-zhb/readout`.
- `READOUT_SKILL_DIR=/path/to/skills/readout bun run deploy` deploys the pushed `HEAD`: refuses a dirty tree or unpushed commit, runs `bun run check`, snapshots the build (optional `READOUT_RELEASES_DIR`), and installs `SKILL.md`, `scripts/`, `assets/`, and `references/` into `READOUT_SKILL_DIR`.
- Rollback: `READOUT_SKILL_DIR=/path/to/skills/readout READOUT_RELEASE=<commit> bun scripts/deploy.ts` reinstalls an existing release snapshot.
- Charts default to **Apache ECharts 6.0.0** (Mint Island palette), shipped as `assets/echarts.min.js`. Legacy `chart:plotly` / explicit `chartEngine: plotly` remains supported via bundled `assets/plotly.min.js`. Doctor makes no network requests.

## 3. Optional Obsidian Plugin: Opening Readouts

- Any note with frontmatter `readout: true` opens in the Readout view automatically.
- **源码** (toolbar) switches the tab to Markdown; the tab remains in Markdown until switched back.
- In Markdown view, the book icon in the view header (**切换为 Readout 视图**) switches back.
- Command palette: **Toggle Readout View / Markdown** toggles the active tab; **生成全样式预览样例 (Generate Style Showcase)** generates an all-styles showcase Readout covering every registered theme, layout, block, chart, and table modifier and opens it directly.
- The view re-renders on file changes (debounced, preserving scroll position).
- `[[wikilinks]]` support native Obsidian hover preview and click/Cmd-click navigation.
- `Cmd+F` / `Ctrl+F` opens in-view text search across all pages.

## 4. Toolbar

| Control | Behavior |
| :--- | :--- |
| 目录 | Toggle the left page-title outline sidebar (collapsed by default) |
| 连读 / 单页 | Switch between continuous scroll and single-page view (`←/→`, `PageUp/PageDown`, `Space`, `Esc`) |
| 搜索 | Open in-view text search (`Cmd+F` / `Ctrl+F`) |
| Status badge | Quiet `✓` when error-free (including `INFO`-only auto-fit/continuation notices); `⚠ N 提示` or `✕ N 错误` when warnings/errors exist. Click to toggle the diagnostics drawer |
| 主题 dropdown | View-only theme preview (does not modify the note's `theme:`) |
| 复制当前页 | Render the current page (or right-click any page → `复制 P<n> 为高清 PNG`) to a 1280×720 PNG and copy to clipboard |
| 导出 HTML | Write `<export folder>/<note name>.html` with pages, CSS, vault images, outline, and charts inlined (Plotly from CDN unless **导出 HTML 内嵌 Plotly** is enabled) |
| 导出 PDF | Render offline in a hidden Electron window and write an exact 16:9 vector PDF to `<export folder>/<note name>.pdf` |
| 源码 | Switch the tab to Markdown |

The status badge reports syntax errors, rendering errors, and unrecovered page overflow. Chart collision and legibility checks run in the CLI Doctor.

### 4.1 Settings

Settings → Community plugins → Readout:

| Setting | Default | Meaning |
| :--- | :--- | :--- |
| HTML 导出文件夹 | `export` | Vault-relative folder for HTML/PDF exports (created if missing; empty = vault root) |
| 导出 HTML 内嵌图表引擎 | on | On (default): inline used chart engines into HTML. Off: load from pinned jsDelivr CDN |
| 自定义主题目录 | `readout/themes` | Vault-relative folder where custom `<id>.json` theme files are loaded by both plugin and Doctor |

Settings are stored per vault in `.obsidian/plugins/readout/data.json`; deploys never overwrite them.

## 5. Themes

Built-in themes are listed in `dsl.md` Part 2. Custom themes are JSON files in the configured custom themes folder (`<customThemesFolder>/<id>.json`), loaded on plugin load (reload plugin after editing) and read by the Doctor on every run.

```json
{
  "id": "my-theme",
  "name": "My Theme",
  "description": "One line",
  "isDark": false,
  "tokens": { "primary": "#0B1F3A", "secondary": "#1E40AF" },
  "chartPalette": { "colorway": ["#1E40AF", "#0F766E", "#B91C1C"] }
}
```

- `id` is required; omitted fields fall back to `light` (or `dark` when `isDark: true`).
- `tokens` keys: `canvas`, `surface`, `subtle`, `tint`, `coverBg`, `coverText`, `coverSub`, `coverAccent`, `primary`, `secondary`, `sky`, `ink`, `body`, `muted`, `rule`, `hairline`, `pos`, `posBg`, `posBorder`, `neg`, `negBg`, `negBorder`, `warn`, `warnBg`, `warnBorder`, `fontSans`, `fontMono`.
- `chartPalette` keys: `colorway`, `plotBg`, `gridColor`, `axisColor`, `textColor`, `mutedText`, `paleBar`, `hoverBg`, `hoverText`, `badgeBg`.

## 6. Doctor

```bash
<skill>/scripts/doctor "<absolute path to readout.md>" [options]
```

| Option | Effect |
| :--- | :--- |
| `--static-only` | Skip live DOM check (reported as `SKIPPED`, not an error) |
| `--screenshots <dir>` | Render `P01.png`, `P02.png`, … (1280×720) to `<dir>` |
| `--vault <name>` | Vault name for the live check (default: folder containing `.obsidian` above the file) |
| `--json` | Machine-readable JSON output |
| `--export-html <file>` | Export standalone HTML headlessly (chromeless, natural scroll, writes sibling `assets/echarts.min.js` by default for fast static/embedded loading) and exit |
| `--inline` | Inline chart engines into a single standalone HTML file when using `--export-html` |
| `--cdn` | Load chart engines from pinned jsDelivr CDN when using `--export-html` |
| `--with-toolbar` | Keep the interactive toolbar and outline sidebar when using `--export-html` |
| `--storyline` | Print page-by-page layout and titles, then exit |
| `--reference` | Print the generated component reference |
| `--showcase [file]` | Generate an all-styles showcase Readout (`.md`) to `[file]` or stdout (combine with `--theme light\|dark`) |
| `--version` | Print the Doctor build id |

Exit codes: `0` no errors (`WARN` and `INFO` allowed), `1` at least one `ERROR`, `2` usage or file error.

Checks:

1. **Syntax** — validates the file against the DSL syntax and registry schemas (`dsl.md`).
2. **Live layout & legibility** — renders the note in a headless Chrome/Chromium browser using the local ECharts/Plotly bundles, runs `fitPages()` (auto-shrink + continuation splitting), and measures page bounds, font legibility, and SVG chart label/legend/element geometry (`--static-only` opts out).

## 7. Diagnostic Codes

Syntax (plugin badge and Doctor):

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `MISSING_READOUT_FLAG` | ERROR | Frontmatter lacks `readout: true` |
| `UNKNOWN_THEME` | ERROR | `theme:` is not a registered or custom theme |
| `UNKNOWN_DIRECTIVE` | ERROR | An `@name:` line is not a supported DSL directive |
| `DISALLOWED_SOURCE_RIGHT` | ERROR | `@source:` includes a retired right-side `\| <note>` footer slot |
| `UNKNOWN_LAYOUT` | ERROR | `@layout:` is not a registered layout id |
| `SLOT_COUNT_OVERFLOW` | ERROR | More `+++` slots than the layout accepts; extra slots are dropped |
| `YAML_PARSE_ERROR` | ERROR | A `block:` / `chart:` body is invalid YAML |
| `UNKNOWN_BLOCK` | ERROR | `block:<id>` is not registered |
| `UNKNOWN_CHART` | ERROR | `chart:<id>` is not registered |
| `BODY_NOT_MAP` | ERROR | Component body is not a YAML mapping |
| `MISSING_BLOCK_KEY` | ERROR | Required block field is missing |
| `MISSING_CHART_KEY` | ERROR | Required chart field is missing |
| `UNKNOWN_FIELD` | ERROR | Component key is not in the component's schema |
| `FIELD_TYPE` | ERROR | Component key has the wrong YAML type |

Layout, auto-fit, and rendering:

| Code | Severity | Where | Meaning |
| :--- | :--- | :--- | :--- |
| `PAGE_AUTO_SHRUNK` | INFO | view + Doctor | Page typography was automatically stepped down to fit 720px |
| `PAGE_CONTINUED` | ERROR | view + Doctor | Single page overflowed and was auto-split onto continuation page(s) (must be manually split or tightened) |
| `PAGE_OVERFLOW_Y` | ERROR | view + Doctor | Content still exceeds 720px height after auto-fit and continuation |
| `PAGE_OVERFLOW_X` | ERROR | view + Doctor | Content exceeds 1280px width |
| `MISSING_IMAGE` | ERROR | view + Doctor | Vault image referenced by `block:image` was not found |
| `CHART_ENGINE_UNAVAILABLE` | ERROR | view | Bundled `plotly.min.js` missing or failed to load |
| `CHART_RENDER_ERR` | ERROR | view | Plotly threw an error rendering a chart |
| `UNKNOWN_CHART_ENGINE` | ERROR | Compiler | Unsupported chart engine in frontmatter |
| `ECHARTS_ERR` | ERROR | Doctor | ECharts could not render the option |
| `PLOTLY_ERR` | ERROR | Doctor | Plotly threw an error rendering a chart |
| `LEGEND_OVERLAP` | ERROR | Doctor | Legend entries overlap each other |
| `LEGEND_PLOT_OVERLAP` | ERROR | Doctor | Legend overlaps the plot area |
| `DATA_LABEL_OVERLAP` | ERROR | Doctor | Two data labels or annotations collide |
| `LABEL_ELEMENT_OVERLAP` | ERROR | Doctor | A data label or annotation collides with a bar, line, or marker |
| `SVG_EDGE_CLIP` | ERROR | Doctor | A label or annotation extends past the chart SVG edge |
| `TILTED_TICKS` | ERROR | Doctor | Plotly rotated axis tick labels |
| `DEFORMED_BARTEXT` | ERROR | Doctor | Plotly shrank or rotated bar text labels |
| `FONT_TOO_SMALL` | WARN | Doctor | Computed body or table font size fell below readable floor (<11.5px body / <10.5px table) |

Doctor environment:

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `LIVE_DOM_UNAVAILABLE` | ERROR | Live layout check could not run inside Obsidian |
| `SCREENSHOT_FAILED` | ERROR | `--screenshots` rendering failed |
| `BUILD_MISMATCH` | WARN | Doctor and installed plugin come from different commits |
| `BAD_CUSTOM_THEME` | ERROR | A custom theme JSON file is invalid |

## 8. Plugin API

`app.plugins.plugins["readout"].api` (also `window.Readout`) exposes `buildId`, `plotlyVersion`, the four registries (`ThemeRegistry`, `LayoutRegistry`, `BlockRegistry`, `ChartRegistry`), `parseReadout`, `compileReadout`, `validateReadout`, `fitPages`, `measurePages`, `renderComponentReference`, `generateShowcaseReadout`, `ensurePlotly()`, `plotlyPath()`, and `customThemesFolder()`.

## Chart engines

All ten semantic chart types use **Apache ECharts** (Mint Island palette) by default — no `chartEngine` field is required. Use `chart:echarts` with a declarative `option` for custom native charts; `chart:plotly` fences or explicit `chartEngine: plotly` remain opt-in only. HTML exports write sibling `assets/echarts.min.js` by default (`--inline` embeds into one file; `--cdn` uses pinned jsDelivr URLs).
