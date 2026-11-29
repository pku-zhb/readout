import { escapeHtml, renderInline } from "./markdown";
import { BlockRegistry } from "./registries";
import type { BlockSpec, FieldSpec, Tone } from "./types";

const TONE_TYPE = "neutral | em | pos | neg | warn";

const EXHIBIT_FIELDS: FieldSpec[] = [
  { key: "title", kind: "string", type: "string", desc: "Optional header label above the block." },
  {
    key: "unit",
    kind: "string",
    type: "string",
    deprecated: true,
    desc: "Legacy right-aligned header note; omit in new drafts (put units in titles, table headers, or charts).",
  },
];

const KV_ROWS_TYPE = "[key, value, tone?][]";
const KV_ROWS_DESC = `Key-value rows. \`tone\` (${TONE_TYPE}) optionally tints the value text.`;

function normTone(raw?: string): Tone {
  if (!raw) return "neutral";
  const s = String(raw).toLowerCase().trim();
  if (s === "pos" || s === "ok" || s === "teal" || s === "up") return "pos";
  if (s === "neg" || s === "bad" || s === "red" || s === "down" || s === "alert") return "neg";
  if (s === "warn" || s === "amber") return "warn";
  if (s === "em" || s === "cobalt" || s === "blue" || s === "accent") return "em";
  return "neutral";
}

function renderExhibitWrap(title: string | undefined, unit: string | undefined, inner: string): string {
  if (!title && !unit) return inner;
  return `<div class="ro-exhibit">
    <div class="ro-exhibit-hd">
      <span class="ro-exhibit-title">${renderInline(title || "")}</span>
      <span class="ro-exhibit-unit">${renderInline(unit || "")}</span>
    </div>
    ${inner}
  </div>`;
}

function renderKvRows(rows: any[]): string {
  if (!Array.isArray(rows) || rows.length === 0) return "";
  const html = rows
    .map((r) => {
      const [k, v, toneRaw] = Array.isArray(r) ? r : [r?.key ?? r?.k, r?.value ?? r?.v, r?.tone];
      const tone = normTone(toneRaw);
      const cls = tone !== "neutral" ? ` is-${tone}` : "";
      return `<div class="ro-kv-row"><span class="ro-kv-k">${renderInline(String(k ?? ""))}</span><span class="ro-kv-v${cls}">${renderInline(String(v ?? ""))}</span></div>`;
    })
    .join("");
  return `<div class="ro-kv">${html}</div>`;
}

/** Label-first metric card: label (top) -> value (middle, ink) -> optional delta/context (bottom). */
function renderMetricCard(
  label: string | undefined,
  value: string,
  delta: string | undefined,
  tone: Tone,
  extraCls = ""
): string {
  const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
  const cls = ["ro-bigval", toneCls.trim(), extraCls.trim()].filter(Boolean).join(" ");
  return `<div class="${cls}">
    ${label ? `<div class="ro-bigval-lbl">${renderInline(label)}</div>` : ""}
    <div class="ro-bigval-num">${renderInline(value)}</div>
    ${delta ? `<div class="ro-bigval-sub">${renderInline(delta)}</div>` : ""}
  </div>`;
}

function parseKpiItem(item: any): { label: string; value: string; delta: string; tone: Tone } {
  if (Array.isArray(item)) {
    // Legacy tuple `[value, label, tone?]`
    return {
      value: String(item[0] ?? ""),
      label: String(item[1] ?? ""),
      delta: "",
      tone: normTone(item[2]),
    };
  }
  return {
    label: String(item?.label ?? item?.name ?? ""),
    value: String(item?.value ?? item?.val ?? ""),
    delta: String(item?.delta ?? item?.sub ?? ""),
    tone: normTone(item?.tone),
  };
}

export const BUILTIN_BLOCKS: BlockSpec[] = [
  {
    id: "cover",
    summary: "Full-bleed title page (`title`, optional `subtitle`, `date`, and `kpis`).",
    fields: [
      { key: "kicker", kind: "string", type: "string", deprecated: true, desc: "Legacy top-left label; omit in new drafts." },
      { key: "date", kind: "string", type: "string", desc: "Top-right date string (quote to avoid YAML date parsing)." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Main headline." },
      { key: "subtitle", kind: "string", type: "string", desc: "Optional subtitle under the headline." },
      { key: "summary", kind: "string", type: "string", deprecated: true, desc: "Legacy opening paragraph; omit in new drafts." },
      {
        key: "kpis",
        kind: "list",
        type: "({ label, value, delta?, tone? } | [value, label, tone?])[]",
        desc: `Optional metric strip rendered label-first. Omit for a clean text cover. \`tone\`: ${TONE_TYPE}.`,
      },
      { key: "meta", kind: "list", type: "[label, value][]", deprecated: true, desc: "Legacy bottom metadata lines; omit in new drafts." },
    ],
    example: `title: Cover Title\nsubtitle: Concise scope line\ndate: "2026-11-24"`,
    renderHtml(data) {
      const kpis: any[] = Array.isArray(data?.kpis) ? data.kpis : [];
      const meta: any[] = Array.isArray(data?.meta) ? data.meta : [];
      const hasKicker = Boolean(data?.kicker);
      const hasDate = Boolean(data?.date);
      const topHtml =
        hasKicker || hasDate
          ? `<div class="ro-cover-top${hasKicker ? "" : " is-quiet"}">
          <span>${renderInline(String(data?.kicker || ""))}</span>
          <span>${escapeHtml(String(data?.date || ""))}</span>
        </div>`
          : "";
      const kpiHtml = kpis
        .map((item) => {
          const k = parseKpiItem(item);
          const toneCls = k.tone !== "neutral" ? ` is-${k.tone}` : "";
          return `<div class="ro-cover-kpi${toneCls}">
            ${k.label ? `<div class="ro-cover-kpi-lbl">${renderInline(k.label)}</div>` : ""}
            <div class="ro-cover-kpi-val">${renderInline(k.value)}</div>
            ${k.delta ? `<div class="ro-cover-kpi-delta${toneCls}">${renderInline(k.delta)}</div>` : ""}
          </div>`;
        })
        .join("");

      const metaHtml = meta
        .map((m) => {
          const [k, v] = Array.isArray(m) ? m : [m?.label ?? m?.k, m?.value ?? m?.v];
          return `<div><strong>${escapeHtml(String(k ?? ""))}</strong>: ${renderInline(String(v ?? ""))}</div>`;
        })
        .join("");

      return `<div class="ro-cover">
        ${topHtml}
        <div class="ro-cover-hero">
          <h1>${renderInline(String(data?.title || ""))}</h1>
          ${data?.subtitle ? `<p class="ro-cover-sub">${renderInline(String(data.subtitle))}</p>` : ""}
          ${data?.summary ? `<p class="ro-cover-summary">${renderInline(String(data.summary))}</p>` : ""}
        </div>
        ${kpis.length ? `<div class="ro-cover-kpis cols-${Math.min(4, Math.max(1, kpis.length))}">${kpiHtml}</div>` : ""}
        ${meta.length ? `<div class="ro-cover-meta">${metaHtml}</div>` : ""}
      </div>`;
    },
  },
  {
    id: "analysis",
    summary: "Hairline-separated commentary items (`head` + free-text `body`) for structured prose analysis.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: "({ head, body } | [head, body])[]",
        desc: "Analytical entries. `head` is a bold lead line; `body` is free text with inline Markdown.",
      },
    ],
    example: `items:\n  - head: Primary driver\n    body: Multi-sentence explanation with **+12%** inline emphasis.`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const html = items
        .map((it) => {
          const head = Array.isArray(it) ? it[0] : it?.head ?? it?.title;
          const body = Array.isArray(it) ? it[1] : it?.body ?? it?.text;
          return `<div class="ro-analysis-item">
            ${head ? `<div class="ro-analysis-head">${renderInline(String(head))}</div>` : ""}
            ${body ? `<div class="ro-analysis-body">${renderInline(String(body))}</div>` : ""}
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-analysis">${html}</div>`);
    },
  },
  {
    id: "qa",
    summary: "Question-and-answer entries with optional speaker label and commentary note.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: "{ who?, q, a, note? }[]",
        desc: "Q&A items. `who` labels the questioner, `q` the question, `a` the answer, `note` an optional interpretation.",
      },
    ],
    example: `items:\n  - who: Analyst\n    q: Question summary\n    a: Management response summary.\n    note: Implication or cross-check.`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const html = items
        .map((it) => {
          const who = it?.who ? `<span class="ro-qa-who">${renderInline(String(it.who))}</span>` : "";
          const q = it?.q ? `<div class="ro-qa-q">${who}<span class="ro-qa-qtxt">${renderInline(String(it.q))}</span></div>` : "";
          const a = it?.a ? `<div class="ro-qa-a">${renderInline(String(it.a))}</div>` : "";
          const note = it?.note ? `<div class="ro-qa-note">${renderInline(String(it.note))}</div>` : "";
          return `<div class="ro-qa-item">${q}${a}${note}</div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-qa">${html}</div>`);
    },
  },
  {
    id: "pillar",
    summary: "Column card with top rule, title, optional prose `body`, optional label-first metric, and optional key-value rows.",
    fields: [
      { key: "tag", kind: "string", type: "string", desc: "Optional small label above the title." },
      { key: "tone", kind: "string", type: TONE_TYPE, desc: "Optional accent color for the top hairline." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Column heading." },
      { key: "body", kind: "string", type: "string", desc: "Optional free-text paragraph (inline Markdown supported)." },
      { key: "kpiLabel", kind: "string", type: "string", desc: "Label shown above `kpi`." },
      { key: "kpi", kind: "string", type: "string", desc: "Optional metric value. Omit when no standalone figure is needed." },
      { key: "kpiSub", kind: "string", type: "string", desc: "Optional context/delta line under `kpi` (used as label above `kpi` if `kpiLabel` is omitted)." },
      { key: "rows", kind: "list", type: KV_ROWS_TYPE, desc: KV_ROWS_DESC },
    ],
    example: `title: Column Heading\nbody: Concise prose explaining the driver and its implication.`,
    renderHtml(data) {
      const tone = normTone(data?.tone);
      const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
      const hasKpi = data?.kpi !== undefined && data?.kpi !== null && String(data.kpi).trim() !== "";
      const label = data?.kpiLabel ? String(data.kpiLabel) : data?.kpiSub ? String(data.kpiSub) : undefined;
      const delta = data?.kpiLabel && data?.kpiSub ? String(data.kpiSub) : undefined;
      return `<div class="ro-pillar${toneCls}">
        ${data?.tag ? `<div class="ro-pillar-tag">${renderInline(String(data.tag))}</div>` : ""}
        <div class="ro-pillar-title">${renderInline(String(data?.title || ""))}</div>
        ${hasKpi ? renderMetricCard(label, String(data.kpi), delta, tone) : ""}
        ${data?.body ? `<p class="ro-pillar-body">${renderInline(String(data.body))}</p>` : ""}
        ${renderKvRows(data?.rows || [])}
      </div>`;
    },
  },
  {
    id: "kpis",
    summary: "Grid of label-first metric cards (`cols` per row).",
    fields: [
      { key: "cols", kind: "number", type: "1 | 2 | 3 | 4", desc: "Cards per row. Default `1`." },
      {
        key: "items",
        kind: "list",
        required: true,
        type: "({ label, value, delta?, tone? } | [value, label?, tone?])[]",
        desc: `Metric cards rendered label-first. \`tone\`: ${TONE_TYPE}.`,
      },
    ],
    example: `cols: 2\nitems:\n  - { label: Metric A, value: "12.4", delta: "+2.1 YoY" }`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const cols = Number(data?.cols || 1);
      const cards = items
        .map((it) => {
          const k = parseKpiItem(it);
          return renderMetricCard(k.label || undefined, k.value, k.delta || undefined, k.tone);
        })
        .join("");
      return `<div class="ro-kpi-grid cols-${cols}">${cards}</div>`;
    },
  },
  {
    id: "kv",
    summary: "Hairline-separated key-value list with optional header and label-first headline metric.",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "kpiLabel", kind: "string", type: "string", desc: "Label shown above `kpi`." },
      { key: "kpi", kind: "string", type: "string", desc: "Optional headline metric above the rows." },
      { key: "kpiSub", kind: "string", type: "string", desc: "Context line (shown above `kpi` when `kpiLabel` is omitted, or below `kpi` when `kpiLabel` is set)." },
      { key: "kpiTone", kind: "string", type: TONE_TYPE, desc: "Optional accent tone for the headline metric." },
      { key: "rows", kind: "list", required: true, type: KV_ROWS_TYPE, desc: KV_ROWS_DESC },
    ],
    example: `title: Parameters\nrows:\n  - [Key A, "10.0"]`,
    renderHtml(data) {
      const kpiTone = normTone(data?.kpiTone ?? data?.tone);
      const hasKpi = data?.kpi !== undefined && data?.kpi !== null && String(data.kpi).trim() !== "";
      const label = data?.kpiLabel ? String(data.kpiLabel) : data?.kpiSub ? String(data.kpiSub) : undefined;
      const delta = data?.kpiLabel && data?.kpiSub ? String(data.kpiSub) : undefined;
      const hero = hasKpi ? renderMetricCard(label, String(data.kpi), delta, kpiTone, "ro-kv-hero") : "";
      return renderExhibitWrap(data?.title, data?.unit, `${hero}${renderKvRows(data?.rows || [])}`);
    },
  },
  {
    id: "flow",
    summary: "Horizontal sequence of nodes connected by operators or arrows.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "steps",
        kind: "list",
        required: true,
        type: `([value, label?, tone?] | "op")[]`,
        desc: "Nodes and operators left to right. A plain string of at most 4 characters renders as an operator; a list renders as a node.",
      },
    ],
    example: `steps:\n  - [Input A, Label A]\n  - "➔"\n  - [Result B, Label B]`,
    renderHtml(data) {
      const steps: any[] = Array.isArray(data?.steps) ? data.steps : [];
      const parts: string[] = [];
      for (const st of steps) {
        if (typeof st === "string" && st.length <= 4) {
          parts.push(`<div class="ro-op">${escapeHtml(st)}</div>`);
        } else if (st && typeof st === "object" && !Array.isArray(st) && "op" in st && !("val" in st) && !("value" in st)) {
          parts.push(`<div class="ro-op">${escapeHtml(String(st.op))}</div>`);
        } else {
          const [val, lbl, toneRaw, trailingOp] = Array.isArray(st)
            ? st
            : [st?.val ?? st?.value, st?.label ?? st?.sub, st?.tone, st?.nextOp];
          const tone = normTone(toneRaw);
          parts.push(`<div class="ro-node${tone !== "neutral" ? ` is-${tone}` : ""}">
            <b>${renderInline(String(val ?? ""))}</b>
            ${lbl ? `<span>${renderInline(String(lbl))}</span>` : ""}
          </div>`);
          if (trailingOp) {
            parts.push(`<div class="ro-op">${escapeHtml(String(trailingOp))}</div>`);
          }
        }
      }
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-flow">${parts.join("")}</div>`);
    },
  },
  {
    id: "barlist",
    summary: "Horizontal proportional ranking bars scaled by numeric score.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: "[label, display, score, tone?][]",
        desc: `\`display\` is printed text; \`score\` (number) scales bar length relative to max |score|. \`tone\`: ${TONE_TYPE}.`,
      },
    ],
    example: `items:\n  - [Item A, "80", 80]\n  - [Item B, "50", 50]`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const parsed = items.map((it) => {
        if (Array.isArray(it)) {
          return { label: it[0], display: it[1], score: Number(it[2] ?? 0), tone: normTone(it[3]) };
        }
        return {
          label: it?.label,
          display: it?.display ?? it?.value,
          score: Number(it?.score ?? it?.num ?? 0),
          tone: normTone(it?.tone),
        };
      });
      const maxScore = Math.max(1e-9, ...parsed.map((p) => Math.abs(p.score)));
      const rows = parsed
        .map((p) => {
          const pct = Math.max(4, Math.min(100, Math.round((Math.abs(p.score) / maxScore) * 100)));
          const cls = p.tone !== "neutral" ? ` is-${p.tone}` : "";
          return `<div class="ro-baritem${cls}" data-ro-pct="${pct}" style="--pct:${pct}%;">
            <span>${renderInline(String(p.label ?? ""))}</span>
            <b>${renderInline(String(p.display ?? ""))}</b>
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-barlist">${rows}</div>`);
    },
  },
  {
    id: "catbar",
    summary: "100% stacked horizontal proportion bars with shared legend.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "categories",
        kind: "list",
        type: "[name, color?][]",
        desc: `Legend items in stack order. \`color\` is a tone (${TONE_TYPE}) or \`#RRGGBB\`; omitted colors use the theme sequence.`,
      },
      {
        key: "bars",
        kind: "list",
        required: true,
        type: "{ label, values: number[] }[]",
        desc: "One row per bar; `values` normalize to 100%. Segments under 14% hide their label.",
      },
    ],
    example: `categories:\n  - [Part A, em]\n  - [Part B, neutral]\nbars:\n  - { label: Row 1, values: [60, 40] }`,
    renderHtml(data, ctx) {
      const palette = [
        ctx.theme.tokens.pos,
        ctx.theme.tokens.secondary,
        "#94A3B8",
        ctx.theme.tokens.neg,
        ctx.theme.tokens.warn,
      ];
      const toneColor = (t?: string, i = 0): string => {
        if (!t) return palette[i % palette.length];
        if (t.startsWith("#")) return t;
        const nt = normTone(t);
        if (nt === "pos") return ctx.theme.tokens.pos;
        if (nt === "neg") return ctx.theme.tokens.neg;
        if (nt === "warn") return ctx.theme.tokens.warn;
        if (nt === "em") return ctx.theme.tokens.secondary;
        return "#94A3B8";
      };

      const cats: { name: string; color: string }[] = (data?.categories || []).map((c: any, idx: number) => {
        if (Array.isArray(c)) return { name: String(c[0]), color: toneColor(c[1], idx) };
        if (typeof c === "string") return { name: c, color: palette[idx % palette.length] };
        return { name: String(c?.name ?? ""), color: toneColor(c?.tone ?? c?.color, idx) };
      });

      const barsHtml = (data?.bars || [])
        .map((b: any) => {
          const vals: number[] = (b?.values || []).map((v: any) => Number(v) || 0);
          const sum = Math.max(1e-9, vals.reduce((a, x) => a + x, 0));
          const segs = vals
            .map((v, idx) => {
              const pct = (v / sum) * 100;
              const col = cats[idx]?.color || palette[idx % palette.length];
              const txt = pct >= 14 ? `${Math.round(pct)}%` : "";
              return `<div class="ro-catseg" data-ro-w="${pct.toFixed(1)}" data-ro-bg="${escapeHtml(col)}" style="width:${pct.toFixed(1)}%;background:${col};">${txt}</div>`;
            })
            .join("");
          return `<div class="ro-catrow">
            <div class="ro-catlabel">${renderInline(String(b?.label || ""))}</div>
            <div class="ro-catbar">${segs}</div>
          </div>`;
        })
        .join("");

      const legendHtml = cats.length
        ? `<div class="ro-catlegend">${cats
            .map((c) => `<span><i class="ro-catdot" data-ro-bg="${escapeHtml(c.color)}" style="background:${c.color};"></i>${escapeHtml(c.name)}</span>`)
            .join("")}</div>`
        : "";

      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-catwrap">${barsHtml}${legendHtml}</div>`);
    },
  },
  {
    id: "matrix",
    summary: "2D grid table with optional cell status shading (`ok:` / `warn:` / `bad:` / `bad!:`).",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "cols", kind: "list", required: true, type: "string[]", desc: "Column headers; first entry labels the row column." },
      {
        key: "rows",
        kind: "list",
        required: true,
        type: "[rowLabel, cell...][]",
        desc: "Cells may start with `ok:`, `warn:`, or `bad:` for shading; add `!` (`bad!:`) to outline a focus cell. Quote prefixed cells.",
      },
    ],
    example: `cols: [Row, Col 1, Col 2]\nrows:\n  - [R1, "ok: 10", "bad!: 20"]`,
    renderHtml(data) {
      const cols: string[] = Array.isArray(data?.cols) ? data.cols : [];
      const rows: any[][] = Array.isArray(data?.rows) ? data.rows : [];
      const ths = cols.map((c) => `<th>${renderInline(String(c))}</th>`).join("");
      const trs = rows
        .map((r) => {
          const tds = (r || [])
            .map((cell, cIdx) => {
              if (cIdx === 0) return `<td>${renderInline(String(cell ?? ""))}</td>`;
              const raw = String(cell ?? "").trim();
              const m = /^(ok|pos|warn|bad|neg)(!)?:\s*([\s\S]*)$/i.exec(raw);
              if (!m) return `<td>${renderInline(raw)}</td>`;
              const kind = m[1].toLowerCase();
              const cls = [
                kind === "ok" || kind === "pos" ? "cell-ok" : kind === "warn" ? "cell-warn" : "cell-bad",
                m[2] === "!" ? "cell-focus" : "",
              ]
                .filter(Boolean)
                .join(" ");
              return `<td class="${cls}">${renderInline(m[3])}</td>`;
            })
            .join("");
          return `<tr>${tds}</tr>`;
        })
        .join("");
      return renderExhibitWrap(
        data?.title,
        data?.unit,
        `<table class="ro-table ro-matrix"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
      );
    },
  },
  {
    id: "vs",
    summary: "Multi-column side-by-side comparison table with left-aligned wrapping text cells.",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "cols", kind: "list", required: true, type: "string[]", desc: "Header row: dimension column + comparison columns." },
      { key: "rows", kind: "list", required: true, type: "[dimension, cell...][]", desc: "Comparison rows; cells accept inline Markdown." },
    ],
    example: `cols: [Dimension, Case A, Case B]\nrows:\n  - [Pricing, Stable, Declining]`,
    renderHtml(data) {
      const cols: string[] = data?.cols || ["Dimension", "Left", "Right"];
      const rows: any[][] = data?.rows || [];
      const ths = cols.map((c) => `<th class="col-left">${renderInline(String(c))}</th>`).join("");
      const trs = rows
        .map((r) => {
          const tds = (r || [])
            .map((c, idx) => `<td class="col-left${idx === 0 ? " ro-vs-dim" : ""}">${renderInline(String(c ?? ""))}</td>`)
            .join("");
          return `<tr>${tds}</tr>`;
        })
        .join("");
      return renderExhibitWrap(
        data?.title,
        data?.unit,
        `<table class="ro-table ro-vs"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
      );
    },
  },
  {
    id: "signposts",
    summary: "Horizontal row of milestone cards (up to 4 columns).",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: `{ time?, title, body?, rows?: ${KV_ROWS_TYPE} }[]`,
        desc: "Milestone cards left to right.",
      },
    ],
    example: `items:\n  - time: Q4\n    title: Checkpoint\n    rows:\n      - [Signal, Detail]`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const cols = Math.min(4, Math.max(1, items.length));
      const cards = items
        .map((it) => {
          return `<div class="ro-signpost">
            ${it?.time ? `<div class="ro-signpost-time">${renderInline(String(it.time))}</div>` : ""}
            <div class="ro-signpost-title">${renderInline(String(it?.title || ""))}</div>
            ${it?.body ? `<div class="ro-signpost-body">${renderInline(String(it.body))}</div>` : ""}
            ${renderKvRows(it?.rows || [])}
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-signposts cols-${cols}">${cards}</div>`);
    },
  },
  {
    id: "section",
    summary: "Full-bleed divider canvas (`title` and optional `number`; use with `@layout: section`).",
    fields: [
      { key: "number", kind: "string", type: "string", desc: "Optional section number or label." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Section headline." },
      {
        key: "subtitle",
        kind: "string",
        type: "string",
        deprecated: true,
        desc: "Legacy subtitle; omit in new drafts (keep only a clean headline).",
      },
      {
        key: "points",
        kind: "list",
        type: "[label, summary?][]",
        deprecated: true,
        desc: "Legacy 2–4 roadmap entries in a bottom strip; omit in new drafts.",
      },
    ],
    example: `number: "01"\ntitle: Section Heading`,
    renderHtml(data) {
      const points: any[] = Array.isArray(data?.points) ? data.points : [];
      const ptsHtml = points
        .map((p) => {
          const [lbl, sum] = Array.isArray(p) ? p : [p?.label ?? p?.title, p?.summary ?? p?.desc];
          return `<div class="ro-section-pt">
            <div class="ro-section-pt-lbl">${renderInline(String(lbl ?? ""))}</div>
            ${sum ? `<div class="ro-section-pt-sum">${renderInline(String(sum))}</div>` : ""}
          </div>`;
        })
        .join("");
      return `<div class="ro-section">
        ${data?.number ? `<div class="ro-section-num">${renderInline(String(data.number))}</div>` : ""}
        <div class="ro-section-hero">
          <h1>${renderInline(String(data?.title || ""))}</h1>
          ${data?.subtitle ? `<p class="ro-section-sub">${renderInline(String(data.subtitle))}</p>` : ""}
        </div>
        ${points.length ? `<div class="ro-section-pts cols-${Math.min(4, Math.max(2, points.length))}">${ptsHtml}</div>` : ""}
      </div>`;
    },
  },
  {
    id: "callout",
    summary: "Left-ruled box for quotes, notes, or highlighted commentary with optional tag, bullets, and attribution.",
    fields: [
      { key: "tag", kind: "string", type: "string", desc: "Optional small label at top." },
      { key: "title", kind: "string", type: "string", desc: "Optional bold heading." },
      { key: "tone", kind: "string", type: TONE_TYPE, desc: "Left rule accent color. Default `neutral`." },
      { key: "body", kind: "string", type: "string", desc: "Free text (inline Markdown supported)." },
      { key: "bullets", kind: "list", type: "string[]", desc: "Optional list items." },
      { key: "source", kind: "string", type: "string", desc: "Optional right-aligned attribution (supports `[[wikilinks]]`)." },
    ],
    example: `title: Note\nbody: Concise supporting text.`,
    renderHtml(data) {
      const tone = normTone(data?.tone || "neutral");
      const cls = tone !== "neutral" ? ` is-${tone}` : "";
      const bullets: any[] = Array.isArray(data?.bullets) ? data.bullets : [];
      const bulletsHtml = bullets.length
        ? `<ul class="ro-list ro-callout-list">${bullets.map((b) => `<li>${renderInline(String(b ?? ""))}</li>`).join("")}</ul>`
        : "";
      return `<div class="ro-callout${cls}">
        ${data?.tag ? `<div class="ro-callout-tag">${renderInline(String(data.tag))}</div>` : ""}
        ${data?.title ? `<div class="ro-callout-title">${renderInline(String(data.title))}</div>` : ""}
        ${data?.body ? `<div class="ro-callout-body">${renderInline(String(data.body))}</div>` : ""}
        ${bulletsHtml}
        ${data?.source ? `<div class="ro-callout-src">— ${renderInline(String(data.source))}</div>` : ""}
      </div>`;
    },
  },
  {
    id: "image",
    summary: "Vault image or external image frame with optional header and caption.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "src",
        kind: "string",
        required: true,
        type: "string",
        desc: "Vault-relative path, attachment filename, `[[file.png]]`, or `https://` URL.",
      },
      { key: "caption", kind: "string", type: "string", desc: "Optional caption below the image." },
      { key: "fit", kind: "string", type: "contain | cover", desc: "Object-fit mode. Default `contain`." },
      { key: "height", kind: "number", type: "px", desc: "Frame height override; default fits remaining slot height." },
    ],
    example: `src: "https://example.com/diagram.png"\ncaption: Diagram caption`,
    renderHtml(data, ctx) {
      const rawSrc = String(data?.src ?? "").trim().replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
      const isRemote = /^(?:https?:\/\/|data:)/i.test(rawSrc);
      const fit = String(data?.fit || "contain").toLowerCase() === "cover" ? "cover" : "contain";
      const headerDeduct = data?.title || data?.unit ? 28 : 0;
      const captionDeduct = data?.caption ? 24 : 0;
      const takeawayDeduct = ctx.hasTakeaway ? 52 : 0;
      const siblingDeduct = ctx.siblingHeightEstPx || 0;
      const visualCount = Math.max(1, ctx.visualItemCount || 1);
      const avail = Math.floor((ctx.slotDim.heightPx - takeawayDeduct - siblingDeduct) / visualCount);
      const heightPx = Math.max(
        120,
        data?.height ? Number(data.height) : avail - headerDeduct - captionDeduct
      );
      const alt = escapeHtml(String(data?.caption || data?.title || rawSrc));
      const imgTag = `<img class="ro-img" data-ro-src="${escapeHtml(rawSrc)}" data-ro-fit="${fit}"${isRemote ? ` src="${escapeHtml(rawSrc)}"` : ""} style="object-fit:${fit};" alt="${alt}" />`;
      const capHtml = data?.caption ? `<div class="ro-img-cap">${renderInline(String(data.caption))}</div>` : "";
      return renderExhibitWrap(
        data?.title,
        data?.unit,
        `<figure class="ro-img-wrap"><div class="ro-img-box" data-ro-height="${heightPx}" style="height:${heightPx}px;">${imgTag}</div>${capHtml}</figure>`
      );
    },
  },
];

export function registerBuiltinBlocks(): void {
  for (const b of BUILTIN_BLOCKS) {
    BlockRegistry.register(b);
  }
}
