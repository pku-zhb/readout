# Readout — DSL Reference

Complete syntax specification for Readout notes. Only the forms documented here are supported. Part 1 defines file structure, directives, inline/block Markdown, tables, and page-fitting behavior. Part 2 (generated from the component registries) lists every theme, layout (with slot dimensions and approximate text/table capacities), block schema, and chart schema.

# Part 1 — Syntax

## 1. Canvas

Every page is a fixed 1280×720 canvas. A content page renders, top to bottom: an optional header (title and optional short section tracker), the layout workspace with its slots, page number, and an optional footer when attribution is needed. Chromeless layouts (`cover`, `section`) omit the header and footer.

## 2. File Structure

```text
---
readout: true
theme: <theme-id>   # optional, default light (built-in: light | dark)
---

<page 1>

---

<page 2>
```

- Frontmatter `readout: true` is required. `theme:` is optional (default `light`; built-in themes are `light` and `dark`, with legacy aliases `gs-light`/`ms-editorial` → `light` and `dark-boardroom` → `dark`; custom themes are documented in `plugin.md`). Other frontmatter keys (`Author`, `date`, `tags`, …) are preserved and ignored by the renderer.
- Pages are separated by a line containing only `---` outside fenced code blocks. Inside a page, use `***` or `___` for a horizontal rule.

## 3. Page Structure

```text
@layout: <layout-id>   # optional; see 3.4 for default

## <page title>

<slot 1>

+++

<slot 2>
```

### 3.1 Directives

A directive is a whole line `@name: value` outside fenced blocks, placed before or alongside page content. Values accept inline Markdown (section 5). Pipe splitting ignores `|` inside `[[target|alias]]` wikilinks.

| Directive | Effect |
| :--- | :--- |
| `@layout: <id>` | Page layout (Part 2). Optional; see 3.4 for default |
| `@tracker: <label>` | Optional short section label above the title (omit when unneeded) |
| `@source: <text>` | Optional footer text rendered literally; omit by default unless attribution is necessary. Optional `\| <right>` places a short note before the page number |

**Deprecated / legacy directives** (still parsed and rendered for backwards compatibility; omit in new Readouts):

| Directive | Legacy behavior |
| :--- | :--- |
| `@tracker: <left> \| <right>` | Right-aligned sub-label on the tracker line |
| `@subtitle: <text>` | Secondary line directly below the title |
| `@takeaway[<tone>\|<tag>]: <text>` | Bottom callout strip above the footer (`tone`: `neutral`, `em`, `pos`, `neg`, `warn`; `@sowhat` is an alias) |

Any other `@name:` line is a syntax error (`UNKNOWN_DIRECTIVE`) and is not rendered.

### 3.2 Title

The first `## ` line appearing before any slot content becomes the page header title. Any subsequent `##` lines render as headings inside their slot.

### 3.3 Slots

A line containing only `+++` (outside fenced blocks) starts the next slot. Slots fill the layout's regions in order. Providing more slots than the layout accepts is a syntax error (`SLOT_COUNT_OVERFLOW`); fewer leaves trailing slots empty. Inside a slot, Markdown elements and fenced components stack vertically.

### 3.4 Default Layout

When `@layout` is omitted: a page containing `block:cover` uses `cover`; a page containing `block:section` uses `section`; otherwise by slot count: 1 → `single`, 2 → `split-56-44`, 3 → `asym-flow`, 4 → `bento-2x2`, more → `single`. (`pillars-3` is kept for backwards compatibility but not recommended due to poor vertical space efficiency.)

### 3.5 Auto-Fit and Continuation Pages

If a content page exceeds 720px vertically after charts render, the renderer runs two automatic passes:

1. **Typography shrink**: steps body/table sizes down in two discrete steps (floor: 12.5px body, 11.5px table), emitting an `INFO` diagnostic (`PAGE_AUTO_SHRUNK`).
2. **Continuation split (Doctor ERROR)**: if the page still overflows at the floor, trailing rows or items from splittable containers (tables with `thead` repeated, `block:analysis`, `block:qa`, `block:kv`, multi-paragraph Markdown) move onto full-width continuation pages repeating header and footer, labeled `P<n> (1/k)`, `P<n> (2/k)`, emitting an `ERROR` diagnostic (`PAGE_CONTINUED`) so Doctor blocks delivery until the page is manually split or tightened.

`PAGE_OVERFLOW_Y` is reported as an `ERROR` only when content still exceeds 720px after auto-fit and continuation splitting (for example, an indivisible oversized chart or image).

## 4. Fenced Components

```text
```block:<id>
<YAML mapping>
```

```chart:<id>
<YAML mapping>
```
```

- `block:<id>` renders structured HTML components; `chart:<id>` renders Plotly charts sized automatically to the slot (deducting estimated height of sibling elements in the same slot unless `height` is explicitly set).
- Component bodies must be YAML mappings. Unlisted keys produce `UNKNOWN_FIELD`; wrong YAML value kinds produce `FIELD_TYPE`.
- Other fenced code block languages (```` ```python ````, ```` ```mermaid ````, …) are not supported inside Readout pages.

### 4.1 YAML Rules

- Standard YAML 1.2, plus one shorthand: a list item on a single line written `- [a, b, c]` is quoted element by element before parsing, so inline commas/colons/symbols in simple tuples need no manual quotes (quote an element that itself contains a comma). Lines containing `{` or `}` are not rewritten.
- Elsewhere (e.g. `cols: [a, b]` or `{ label: x }`), quote strings containing `, `, `: `, ` #`, or starting with `%`, `@`, `` ` ``, `[`, `{`, `&`, `*`, `!`, `|`, `>`.
- Semantic tones: `neutral`, `em`, `pos`, `neg`, `warn`.
- Block text fields accept inline Markdown (section 5). Chart text fields (titles, axis labels, annotations, legend names) are plain text; Plotly honors `<br>` and `<b>…</b>`.
- Number format strings use `"prefix{:.Nf}suffix"`, where `N` is the decimal precision (e.g. `"${:.0f}"`, `"{:.1f}%"`).

## 5. Inline Markdown

Applies to Markdown text, table cells, directive values, and block text fields.

| Syntax | Result |
| :--- | :--- |
| `**bold**`, `*italic*`, `` `code` `` | Emphasis (bold uses tabular numerals) and inline code |
| `[num:text]` or `[n:text]` | Inline tabular-numeral highlight (`<span class="ro-num">`) |
| `[pos:text]`, `[neg:text]`, `[warn:text]`, `[em:text]`, `[navy:text]` | Semantic badge |
| `[label](https://…)` | External link (`http`/`https` only) |
| `[[Note]]`, `[[Note\|Label]]` | Obsidian wikilink (clickable with hover preview in the view) |
| `<br>` | Line break (all other raw HTML is escaped and shown as text) |

`$` is always literal (no math parsing).

## 6. Markdown Blocks Inside Slots

| Element | Syntax |
| :--- | :--- |
| Headings | `#` to `####` |
| Paragraph | Consecutive non-blank lines, joined with spaces |
| Lists | `- `, `* `, or `1. ` (single level) |
| Quote | `> ` lines |
| Horizontal rule | `***` or `___` |
| Table | GFM pipe table with alignment row (section 6.1) |

Not supported: nested lists, inline Markdown images (use `block:image`), Markdown callouts (use `block:callout`), task lists, LaTeX math, raw HTML, non-component code fences.

### 6.1 Tables

- Alignment row `:---`, `---:`, `:---:`. Without markers, column 1 and `[wrap]` columns left-align; remaining columns right-align.
- **Header column modifiers** at the start of a header cell:
  - `[wrap]` — left-aligned wrapping text column.
  - `[w:XX%]` — explicit column width percentage (switches the table to `table-layout: fixed`).
  - `[w:XX% wrap]` — combined width and wrap.
- **Grouped super-header**: optional row directly above the column header row using `[span:N] Label`.
- **Row modifiers** at the start of cell 1: `[total]` (bold total row with top rule), `[alert]` (negative highlight), `[pos]` (positive highlight), `[group]` (section divider row; spans full width when remaining cells are empty), `[muted]` (de-emphasized memo row).
- **Table footnotes**: lines immediately following a table starting with `^ ` render as small muted notes directly below the table (optional; omit by default unless needed to prevent misreading).
- Use `\|` for a literal pipe; `|` inside `[[target|label]]` requires no escaping.

## Chart engines

Set `chartEngine: echarts` alongside `readout: true` in new notes. All ten semantic chart types use the Readout research palette in this mode. Notes without the field retain their historical Plotly geometry. Use `chart:echarts` with a declarative `option` for native charts; `chart:plotly` and plain `plotly` fences always use Plotly. Both engines may appear on the same page. HTML exports load only the engines used, from pinned jsDelivr URLs; use `--inline` for fully offline viewing and isolated Raft cover checks.
