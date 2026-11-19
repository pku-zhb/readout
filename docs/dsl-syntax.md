# Readout — DSL Reference

This is the complete syntax of a Readout note. Only the forms written here are supported. Part 1 covers file structure, directives, and Markdown. Part 2, generated from the plugin's registries, lists every theme, layout, block, and chart with all accepted keys.

# Part 1 — Syntax

## 1. Canvas

Every page is a fixed 1280×720 canvas. A content page has, top to bottom: a header (tracker line, title, subtitle), the layout workspace with its slots, an optional takeaway strip, and a footer (source on the left, note and page number on the right). Chromeless layouts (`cover`, `section`) drop header, takeaway, and footer.

## 2. File Structure

```markdown
---
readout: true
theme: gs-light
---

<page 1>

---

<page 2>
```

- Frontmatter `readout: true` is required. `theme:` is optional (default `gs-light`; see Part 2 and custom themes in `plugin.md`). Other frontmatter keys (`Author`, `date`, `tags`, …) are ignored by the plugin.
- Pages are separated by a line containing only `---` outside fenced code blocks. `---` therefore cannot be a horizontal rule inside a page; use `***`.

## 3. Page Structure

```markdown
@layout: split-56-44
@tracker: 01 · Section | Unit: USD bn
@takeaway[neg]: One-line implication.
@source: Company filings | Note on the right

## Page conclusion title

<slot 1>

+++

<slot 2>
```

### 3.1 Directives

A directive is a whole line `@name: value` outside fenced blocks, conventionally at the top of the page. Values accept inline Markdown (section 5).

| Directive | Effect |
| :--- | :--- |
| `@layout: <id>` | Layout of this page (Part 2). See 3.4 for the default when omitted |
| `@tracker: <left> \| <right>` | Small line above the title; text after `\|` is right-aligned. Right part optional |
| `@subtitle: <text>` | Line under the title |
| `@takeaway: <text>` | Takeaway strip above the footer, neutral tone |
| `@takeaway[<tone>]: <text>` | Same, colored by tone: `neutral`, `em`, `pos`, `neg`, `warn` |
| `@takeaway[<tone>\|<tag>]: <text>` | Same, with a custom tag label |
| `@takeaway[<tag>]: <text>` | Neutral tone with a custom tag label |
| `@source: <left> \| <right>` | Footer: left renders as `资料来源：<left>`; right part optional |

Default takeaway tags by tone: `neutral` → 核心推论, `em` → 核心推论, `pos` → 核心验证, `neg` → 风险 / 瓶颈, `warn` → 关键观察.

Any other `@name:` line is an error (`UNKNOWN_DIRECTIVE`) and is not rendered.

### 3.2 Title

The first `## ` line that appears before any slot content becomes the page title (rendered in the header). Later `##` lines render as headings inside their slot.

### 3.3 Slots

A line containing only `+++` (outside fenced blocks) starts the next slot. Slots fill the layout's positions in order. More slots than the layout accepts is an error (`SLOT_COUNT_OVERFLOW`); fewer leaves positions empty. Inside a slot, items (Markdown and fenced components) stack vertically.

### 3.4 Default layout

When `@layout` is omitted: a page containing `block:cover` → `cover`, `block:section` → `section`; otherwise by slot count: 1 → `single`, 2 → `split-56-44`, 3 → `pillars-3`, 4 → `pillars-4`, more → `single`.

## 4. Fenced Components

````markdown
```block:<id>
<YAML body>
```

```chart:<id>
<YAML body>
```
````

- `block:` renders HTML components; `chart:` renders Plotly charts sized to the slot automatically. Both are listed in Part 2 with every accepted key.
- The body must be a YAML mapping. Keys not listed in Part 2 are errors (`UNKNOWN_FIELD`); wrong kinds are errors (`FIELD_TYPE`).
- Other fenced code blocks (```` ```python ````, ```` ```mermaid ````, …) are not supported inside Readouts.

### 4.1 YAML rules

- Standard YAML 1.2, plus one convenience: a list item on a single line written `- [a, b, c]` is quoted item by item before parsing, so `- [27E 供给, $14.5/GB, neg]` needs no quotes. Inside such a line, quote an item that itself contains a comma. Lines containing `{` or `}` are not rewritten.
- Everywhere else (for example `cols: [a, b]` or `{ label: x }`), quote strings containing `, `, `: `, ` #`, or starting with `%`, `@`, `` ` ``, `[`, `{`, `&`, `*`, `!`, `|`, `>`.
- Tones: `neutral`, `em`, `pos`, `neg`, `warn`.
- Text fields of blocks accept inline Markdown (section 5). Chart text (titles inside the plot, labels, legend names) is plain text; Plotly honors `<br>` and `<b>…</b>`.
- In `"prefix{:.Nf}suffix"` number formats, `N` is the number of decimals, e.g. `"${:.0f}"` → `$153`, `"{:.1f}%"` → `12.3%`.

## 5. Inline Markdown

Applies to Markdown text, table cells, directive values, and block text fields.

| Syntax | Result |
| :--- | :--- |
| `**bold**`, `*italic*`, `` `code` `` | Emphasis and code |
| `[label](https://…)` | External link (http/https only) |
| `[[Note]]`, `[[Note\|Label]]` | Obsidian wikilink, clickable in the view |
| `[pos:text]`, `[neg:text]`, `[warn:text]`, `[em:text]`, `[navy:text]` | Colored pill badge |
| `<br>` | Line break (the only HTML allowed; all other HTML is shown as text) |

`$` is literal (no math), so `$14.5/GB` needs no escaping.

## 6. Markdown Blocks Inside Slots

| Element | Syntax |
| :--- | :--- |
| Headings | `#` to `####` |
| Paragraph | Consecutive non-blank lines, joined with spaces |
| Lists | `- `, `* `, or `1. ` — one level only |
| Quote | `> ` lines |
| Rule | `***` or `___` |
| Table | GFM pipe table with alignment row (see 6.1) |

Not supported: nested lists, inline images (use `block:image`), callouts (use `block:callout`), footnotes, task lists, math, raw HTML, non-component code fences.

### 6.1 Tables

- Alignment row `:---`, `---:`, `:---:`; without markers the first column is left-aligned and the rest right-aligned.
- Optional grouped super-header row directly above the column header using `[span:N] Label`, e.g. `| | [span:2] Actual | [span:2] Forecast |`.
- Row modifiers as the start of the first cell: `[total]` (bold total row), `[alert]` (red row), `[pos]` (green row), `[group]` (section row; with all other cells empty it spans the full width), `[muted]` (de-emphasized note/memo row).
- `\|` is a literal pipe; `|` inside `[[target|label]]` needs no escaping.

## 7. Complete Example

````markdown
---
readout: true
theme: gs-light
---

@layout: cover

```block:cover
kicker: SECTOR NOTE
date: "2026-11-19"
title: Example Readout
subtitle: One-line scope
kpis:
  - [+38%, FY27E revenue growth, pos]
  - [34.2%, FY27E operating margin, em]
```

---

@layout: split-56-44
@tracker: 01 · Demand | Unit: EB
@takeaway[neg]: Supply cannot cover 2027E demand without lower memory attach.
@source: Company filings | Model as of 2026-11

## Server demand adds 25.6 EB and exceeds the 52.1 EB supply cap

```chart:waterfall
title: 2025A → 2027E demand bridge
unit: EB
ceiling: { y: 52.1, label: "27E supply cap 52.1 EB" }
items:
  - [2025A, start, 39.3]
  - [Consumer, delta, -2.4]
  - [Server & AI, delta, 25.6]
  - [2027E, total]
```

+++

```block:kv
title: Clearing check
rows:
  - [27E demand, 62.5 EB]
  - [27E supply, 52.1 EB, neg]
```
````
