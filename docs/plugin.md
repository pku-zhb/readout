# Readout — Plugin and Doctor Manual

This is the reference for the `readout` Obsidian plugin and its CLI Doctor. It describes the tools as built; it says nothing about how a good Readout should read (that lives in the skill's `authoring/` guide).

## 1. Components

| Part | Where it runs | Role |
| :--- | :--- | :--- |
| Plugin | Obsidian desktop, vault `.obsidian/plugins/readout/` | Renders `readout: true` notes as 1280×720 pages, exports HTML/PDF |
| Doctor | `bun`, from the skill: `readout/scripts/doctor` | Validates a Readout: syntax, optional style rules, live layout inside Obsidian |
| References | `readout/references/` | This manual and the DSL reference (`dsl.md`) |

Plugin, Doctor, and references are built from one readout commit and deployed together, so they always agree.

## 2. Install, Versions, Rollback

- Source: `~/lab/obsidian/packages/readout` (GitHub `pku-zhb/readout`).
- `bun run deploy` deploys the pushed `HEAD`: it refuses a dirty tree or an unpushed commit, runs `bun run check`, snapshots the build to `~/lab/obsidian/releases/readout/<commit>/{plugin,skill}`, installs the plugin files (`main.js`, `manifest.json`, `styles.css`, `plotly.min.js`) into the vault, installs `scripts/` and `references/` into the skill, and reloads the plugin if Obsidian is running.
- Rollback: `READOUT_RELEASE=<commit> bun scripts/deploy.ts` reinstalls an existing snapshot.
- The deploy never touches the skill's `SKILL.md` or `authoring/` folder.
- Charts use Plotly 2.35.2, shipped as `plotly.min.js` next to `main.js`. The view, PDF print, and Doctor never load anything from the network; only HTML exports with embedding off reference the CDN.

## 3. Opening Readouts

- A note whose frontmatter has `readout: true` opens in the Readout view automatically.
- **源码** (toolbar) switches the tab to Markdown; the tab stays in Markdown until you switch back.
- In Markdown view, the book icon in the view header (**切换为 Readout 视图**) switches back.
- Command palette: **Toggle Readout View / Markdown** toggles the active tab.
- The view re-renders whenever the file changes on disk (debounced, preserving scroll position).
- `[[wikilinks]]` inside pages support native Obsidian hover preview and are clickable (Cmd/Ctrl-click opens in a new tab).
- `Cmd+F` / `Ctrl+F` opens the in-view text search bar across all pages.

## 4. Toolbar

| Control | Behavior |
| :--- | :--- |
| 目录 | Toggle the left conclusion outline sidebar (`P1..Pn` titles, highlights current page, click to jump; collapsed by default) |
| 连读 / 单页 | Switch between continuous vertical reading and one-page view (`←/→`, `PageUp/PageDown`, `Space`, `Esc` to exit; syncs current page) |
| 搜索 | Open in-view text search (`Cmd+F` / `Ctrl+F`) with hit highlighting and navigation |
| Status badge | Quiet `✓` when clean; `⚠ N 提示` or `✕ N 错误` when issues exist. Click to open the diagnostics drawer |
| 主题 dropdown | Preview another theme. View-only; the file's `theme:` is not changed |
| 复制当前页 | Render the current page (or right-click any page → `复制 P<n> 为高清 PNG`) to a 1280×720 PNG and copy it to the clipboard |
| 导出 HTML | Writes `<export folder>/<note name>.html` (folder from Settings, default `export` at the vault root), overwriting an existing file. Pages, CSS, local vault images, outline, and chart data are inlined. Plotly is loaded from `cdn.plot.ly` at the pinned version unless **导出 HTML 内嵌 Plotly** is on (≈4.6 MB, offline) |
| 导出 PDF | Renders offline (Plotly and vault images inlined) in a hidden Electron window, waits for all charts to finish, and writes an exact 16:9 vector PDF to `<export folder>/<note name>.pdf` (falls back to the system print dialog if offscreen rendering is unavailable) |
| 源码 | Switch the tab to Markdown |

The status badge shows syntax diagnostics (section 7, "Syntax"), rendering errors, and page overflow. Style rules and chart collision checks run only in the Doctor.

### 4.1 Settings

Settings → Community plugins → Readout:

| Setting | Default | Meaning |
| :--- | :--- | :--- |
| HTML 导出文件夹 | `export` | Vault-relative folder for 导出 HTML; created if missing. Empty = vault root |
| 导出 HTML 内嵌 Plotly | off | On: inline the bundled Plotly (offline, ≈4.6 MB). Off: CDN script tag at the same version |

Settings are stored per vault in `.obsidian/plugins/readout/data.json`; deploys never overwrite them.

## 5. Themes

Built-in themes are listed in the DSL reference. Custom themes are JSON files in the vault folder `05 Obsidian/readout/themes/<id>.json`, loaded when the plugin loads (reload the plugin after editing) and by the Doctor on every run.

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

- `id` is required; every other key is optional and falls back to `gs-light`.
- `tokens` keys: `canvas`, `surface`, `subtle`, `tint`, `coverBg`, `coverText`, `coverSub`, `coverAccent`, `primary`, `secondary`, `sky`, `ink`, `body`, `muted`, `rule`, `hairline`, `pos`, `posBg`, `posBorder`, `neg`, `negBg`, `negBorder`, `warn`, `warnBg`, `warnBorder`, `fontSans`, `fontMono`.
- `chartPalette` keys: `colorway`, `plotBg`, `gridColor`, `axisColor`, `textColor`, `mutedText`, `paleBar`, `hoverBg`, `hoverText`, `badgeBg`.

## 6. Doctor

```bash
<skill>/scripts/doctor "<absolute path to readout.md>" [options]
```

| Option | Effect |
| :--- | :--- |
| `--static-only` | Skip the live layout check. Reported as `SKIPPED`, not an error |
| `--screenshots <dir>` | Also write `P01.png`, `P02.png`, … (1280×720) to `<dir>` |
| `--style <file>` | Style rules JSON. Default: `<skill>/authoring/lint.json` when it exists |
| `--no-style` | Disable style rules |
| `--vault <name>` | Vault name for the live check. Default: the folder containing `.obsidian` above the file |
| `--json` | Machine-readable report |
| `--storyline` | Print page-by-page conclusion outline (titles, takeaways, `@source` presence) and exit |
| `--reference` | Print the generated component reference |
| `--version` | Print the Doctor build id |

Exit codes: `0` no errors (warnings allowed), `1` at least one error, `2` usage or file error.

Checks, in order:

1. **Syntax** — the Readout against the DSL contract (`dsl.md`). Always on.
2. **Style** — preferences from the style rules file (section 6.1). Warnings only.
3. **Live layout** — renders the Readout inside the running Obsidian with the plugin's bundled Plotly, then measures every page and chart. It needs Obsidian running, the readout plugin enabled, and the file inside the vault. If it cannot run, the Doctor reports `LIVE_DOM_UNAVAILABLE` as an error; pass `--static-only` to accept a static-only result explicitly.

The view and the Doctor share one overflow rule: a page whose content exceeds 720px height or 1280px width (2px tolerance) is an error in both.

### 6.1 Style rules file

```json
{
  "requireActionTitle": true,
  "requireSource": true,
  "maxBulletWidth": 54,
  "bannedPhrases": ["裂痕", "冰山"]
}
```

- `requireActionTitle` — content pages (layouts with header/footer) need a `## ` title.
- `requireSource` — content pages need a `@source:` attribution footer.
- `maxBulletWidth` — maximum width of one Markdown bullet; a CJK character counts 1, any other character 0.55. Pills and `**` markers are not counted.
- `bannedPhrases` — must not appear in titles, subtitles, `@takeaway`, Markdown, or block text.
- Unknown keys produce `STYLE_CONFIG_UNKNOWN_KEY`.

## 7. Diagnostic Codes

Syntax (plugin badge and Doctor):

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `MISSING_READOUT_FLAG` | ERROR | Frontmatter lacks `readout: true` |
| `UNKNOWN_THEME` | ERROR | `theme:` is not a registered or custom theme |
| `UNKNOWN_DIRECTIVE` | ERROR | An `@name:` line that is not a DSL directive; it is not rendered |
| `UNKNOWN_LAYOUT` | ERROR | `@layout:` is not registered |
| `SLOT_COUNT_OVERFLOW` | ERROR | More `+++` slots than the layout accepts; extra slots are dropped |
| `YAML_PARSE_ERROR` | ERROR | A `block:` / `chart:` body is not valid YAML |
| `UNKNOWN_BLOCK` | ERROR | `block:<id>` is not registered |
| `UNKNOWN_CHART` | ERROR | `chart:<id>` is not registered |
| `BODY_NOT_MAP` | ERROR | A component body is not a `key: value` mapping |
| `MISSING_BLOCK_KEY` | ERROR | A required block key is missing |
| `MISSING_CHART_KEY` | ERROR | A required chart key is missing |
| `UNKNOWN_FIELD` | ERROR | A component key that the reference does not list |
| `FIELD_TYPE` | ERROR | A key has the wrong YAML kind (e.g. a number where a list is required) |

Layout and rendering:

| Code | Severity | Where | Meaning |
| :--- | :--- | :--- | :--- |
| `PAGE_OVERFLOW_Y` | ERROR | view + Doctor | Content taller than 720px |
| `PAGE_OVERFLOW_X` | ERROR | view + Doctor | Content wider than 1280px |
| `MISSING_IMAGE` | ERROR | view + Doctor | A vault image referenced by `block:image` was not found |
| `PLOTLY_UNAVAILABLE` | ERROR | view | Bundled `plotly.min.js` missing or failed to load |
| `PLOTLY_RENDER_ERR` | ERROR | view | Plotly rejected a chart |
| `PLOTLY_ERR` | ERROR | Doctor | Plotly rejected a chart |
| `LEGEND_OVERLAP` | ERROR | Doctor | Legend entries overlap each other |
| `LEGEND_PLOT_OVERLAP` | ERROR | Doctor | Legend overlaps the plot area |
| `DATA_LABEL_OVERLAP` | ERROR | Doctor | Two data labels or annotations collide |
| `SVG_EDGE_CLIP` | ERROR | Doctor | A label extends past the chart edge |
| `TILTED_TICKS` | ERROR | Doctor | Plotly rotated axis tick labels |
| `DEFORMED_BARTEXT` | ERROR | Doctor | Plotly shrank or rotated bar labels |

Doctor environment:

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `LIVE_DOM_UNAVAILABLE` | ERROR | Live layout check could not run (reason included) |
| `SCREENSHOT_FAILED` | ERROR | `--screenshots` was requested but failed |
| `BUILD_MISMATCH` | WARN | Doctor and installed plugin come from different commits |
| `BAD_CUSTOM_THEME` | ERROR | A custom theme JSON is invalid |
| `STYLE_CONFIG_INVALID` | ERROR | The style rules file is not valid JSON |
| `STYLE_CONFIG_UNKNOWN_KEY` | WARN | The style rules file has keys the Doctor does not know |

Style (Doctor only, from the style rules file):

| Code | Severity | Meaning |
| :--- | :--- | :--- |
| `STYLE_MISSING_TITLE` | WARN | Content page without a `## ` title |
| `STYLE_MISSING_SOURCE` | WARN | Content page without a `@source:` footer |
| `STYLE_BANNED_PHRASE` | WARN | Text contains a banned phrase |
| `STYLE_BULLET_TOO_LONG` | WARN | A bullet exceeds `maxBulletWidth` |

## 8. Plugin API

`app.plugins.plugins["readout"].api` (also `window.Readout`) exposes `buildId`, `plotlyVersion`, the four registries (`ThemeRegistry`, `LayoutRegistry`, `BlockRegistry`, `ChartRegistry`), `parseReadout`, `compileReadout`, `validateReadout`, `measurePages`, `renderComponentReference`, `ensurePlotly()`, and `plotlyPath()`. Components registered at runtime through the registries render like built-ins but are not covered by the deployed reference.
