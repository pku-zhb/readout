import { escapeHtml, renderInline } from "./markdown";
import { BlockRegistry } from "./registries";
import type { BlockSpec, FieldSpec, Tone } from "./types";

const TONE_TYPE = "neutral | em | pos | neg | warn";

const EXHIBIT_FIELDS: FieldSpec[] = [
  { key: "title", kind: "string", type: "string", desc: "Exhibit header above the block." },
  { key: "unit", kind: "string", type: "string", desc: "Unit or scope note, right-aligned in the exhibit header." },
];

const KV_ROWS_TYPE = `[key, value, tone?][]`;
const KV_ROWS_DESC = `Hairline ledger rows. \`tone\` (${TONE_TYPE}) colors the value.`;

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
  return `<div class="ibd-exhibit">
    <div class="ibd-exhibit-hd">
      <span class="ibd-exhibit-title">${renderInline(title || "")}</span>
      <span class="ibd-exhibit-unit">${renderInline(unit || "")}</span>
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
      return `<div class="ibd-kv-row"><span class="ibd-kv-k">${renderInline(String(k ?? ""))}</span><span class="ibd-kv-v${cls}">${renderInline(String(v ?? ""))}</span></div>`;
    })
    .join("");
  return `<div class="ibd-kv">${html}</div>`;
}

export const BUILTIN_BLOCKS: BlockSpec[] = [
  {
    id: "cover",
    summary: "Flagship institutional report cover with kicker, title, subtitle, 3–4 KPI ledger strip, and metadata.",
    fields: [
      { key: "kicker", kind: "string", type: "string", desc: "Small uppercase line at the top left." },
      { key: "date", kind: "string", type: "string", desc: "Date shown at the top right (quote it if YAML would parse it)." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Cover headline." },
      { key: "subtitle", kind: "string", type: "string", desc: "One-line subtitle under the headline." },
      { key: "kpis", kind: "list", type: "[value, label, tone?][]", desc: `KPI strip; 2–4 items render in one row. \`tone\`: ${TONE_TYPE}.` },
      { key: "meta", kind: "list", type: "[label, value][]", desc: "Metadata lines at the bottom (`label：value`)." },
    ],
    example: `kicker: SECTOR DEEP DIVE · CROSS-CHECK\ndate: 2026-11-19\ntitle: Global Memory Supply & Pricing\nsubtitle: 2024A–2028E Cross-Model Reconciliation\nkpis:\n  - [-21.6%, 27E DRAM Deficit, neg]\nmeta:\n  - [Primary Sources, Company filings & Feishu master model]`,
    renderHtml(data) {
      const kpis: any[] = Array.isArray(data?.kpis) ? data.kpis : [];
      const meta: any[] = Array.isArray(data?.meta) ? data.meta : [];
      const kpiHtml = kpis
        .map((item) => {
          const [val, lbl, toneRaw] = Array.isArray(item) ? item : [item?.val ?? item?.value, item?.label, item?.tone];
          const tone = normTone(toneRaw);
          return `<div class="ibd-cover-kpi">
            <div class="ibd-cover-kpi-val${tone !== "neutral" ? ` is-${tone}` : ""}">${renderInline(String(val ?? ""))}</div>
            <div class="ibd-cover-kpi-lbl">${renderInline(String(lbl ?? ""))}</div>
          </div>`;
        })
        .join("");

      const metaHtml = meta
        .map((m) => {
          const [k, v] = Array.isArray(m) ? m : [m?.label ?? m?.k, m?.value ?? m?.v];
          return `<div><strong>${escapeHtml(String(k ?? ""))}</strong>：${renderInline(String(v ?? ""))}</div>`;
        })
        .join("");

      return `<div class="ibd-cover">
        <div class="ibd-cover-top">
          <span>${renderInline(String(data?.kicker || ""))}</span>
          <span>${escapeHtml(String(data?.date || ""))}</span>
        </div>
        <div class="ibd-cover-hero">
          <h1>${renderInline(String(data?.title || ""))}</h1>
          ${data?.subtitle ? `<p class="ibd-cover-sub">${renderInline(String(data.subtitle))}</p>` : ""}
        </div>
        ${kpis.length ? `<div class="ibd-cover-kpis cols-${Math.min(4, Math.max(2, kpis.length))}">${kpiHtml}</div>` : ""}
        ${meta.length ? `<div class="ibd-cover-meta">${metaHtml}</div>` : ""}
      </div>`;
    },
  },
  {
    id: "pillar",
    summary: "Single executive thesis column (`tag` + `title` + `kpi` BigValue + `rows` KV ledger).",
    fields: [
      { key: "tag", kind: "string", type: "string", desc: "Small label above the title, e.g. `01 · DRAM 短缺`." },
      { key: "tone", kind: "string", type: TONE_TYPE, desc: "Accent color of the column top rule and KPI." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Column thesis title." },
      { key: "kpi", kind: "string", type: "string", desc: "Big headline value." },
      { key: "kpiSub", kind: "string", type: "string", desc: "Caption under `kpi`." },
      { key: "rows", kind: "list", type: KV_ROWS_TYPE, desc: KV_ROWS_DESC },
    ],
    example: `tag: 01 · DRAM 短缺\ntone: neg\ntitle: 服务器放量压倒消费减产\nkpi: -14.3 EB\nkpiSub: 2027E 无约束缺口\nrows:\n  - [27E 需求, 66.4 EB]\n  - [27E 供给, 52.1 EB]`,
    renderHtml(data) {
      const tone = normTone(data?.tone);
      const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
      return `<div class="ibd-pillar${toneCls}">
        ${data?.tag ? `<div class="ibd-pillar-tag">${renderInline(String(data.tag))}</div>` : ""}
        <div class="ibd-pillar-title">${renderInline(String(data?.title || ""))}</div>
        ${
          data?.kpi
            ? `<div class="ibd-bigval${toneCls}">
                <div class="ibd-bigval-num">${renderInline(String(data.kpi))}</div>
                ${data?.kpiSub ? `<div class="ibd-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
              </div>`
            : ""
        }
        ${renderKvRows(data?.rows || [])}
      </div>`;
    },
  },
  {
    id: "kpis",
    summary: "Evidence.dev style BigValue KPI cards (1-column stack or N-column row).",
    fields: [
      { key: "cols", kind: "number", type: "1 | 2 | 3 | 4", desc: "Cards per row. Default `1` (vertical stack)." },
      { key: "items", kind: "list", required: true, type: "[value, sub?, tone?][]", desc: `KPI cards. \`tone\`: ${TONE_TYPE}.` },
    ],
    example: `cols: 1\nitems:\n  - ["+1.14 / +2.13 EB", 27E/28E 跨模型 HBM 缺口, neg]\n  - [$14.5–15.8/GB, 26Q3 混合实现均价, em]`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const cols = Number(data?.cols || 1);
      const cards = items
        .map((it) => {
          const [val, sub, toneRaw] = Array.isArray(it) ? it : [it?.value ?? it?.val, it?.sub ?? it?.label, it?.tone];
          const tone = normTone(toneRaw);
          const toneCls = tone !== "neutral" ? ` is-${tone}` : "";
          return `<div class="ibd-bigval${toneCls}">
            <div class="ibd-bigval-num">${renderInline(String(val ?? ""))}</div>
            ${sub ? `<div class="ibd-bigval-sub">${renderInline(String(sub))}</div>` : ""}
          </div>`;
        })
        .join("");
      return `<div class="ibd-kpi-grid cols-${cols}">${cards}</div>`;
    },
  },
  {
    id: "kv",
    summary: "Hairline-separated Key-Value analytical ledger with optional hero `kpi` header.",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "kpi", kind: "string", type: "string", desc: "Optional hero value above the rows." },
      { key: "kpiSub", kind: "string", type: "string", desc: "Caption under `kpi`." },
      { key: "kpiTone", kind: "string", type: TONE_TYPE, desc: "Color of `kpi`." },
      { key: "rows", kind: "list", required: true, type: KV_ROWS_TYPE, desc: KV_ROWS_DESC },
    ],
    example: `title: 核心假设对账\nkpi: $14.5–15.8/GB\nkpiSub: 26Q3 实绩锚\nkpiTone: em\nrows:\n  - [26E Server DDR5, "$18.6/GB", em]\n  - [28E 空头情景, "$6.4/GB", neg]`,
    renderHtml(data) {
      const kpiTone = normTone(data?.kpiTone ?? data?.tone);
      const hero = data?.kpi
        ? `<div class="ibd-bigval${kpiTone !== "neutral" ? ` is-${kpiTone}` : ""}" style="margin-bottom:8px;">
            <div class="ibd-bigval-num">${renderInline(String(data.kpi))}</div>
            ${data?.kpiSub ? `<div class="ibd-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
          </div>`
        : "";
      return renderExhibitWrap(data?.title, data?.unit, `${hero}${renderKvRows(data?.rows || [])}`);
    },
  },
  {
    id: "flow",
    summary: "Horizontal value-driver / unit-economics formula chain (`A × B = C ➔ D`).",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "steps",
        kind: "list",
        required: true,
        type: `([value, label?, tone?] | "op")[]`,
        desc: "Nodes and operators in reading order. A plain string of at most 4 characters (`\"×\"`, `\"=\"`, `\"➔\"`, `\"+\"`) is an operator; a list is a node.",
      },
    ],
    example: `steps:\n  - [8%–11%, HBM Bit 份额]\n  - "×"\n  - [2.8–3.2×, 晶圆耗片折损]\n  - "="\n  - [22% → 29%, 吞噬总晶圆, em]\n  - "➔"\n  - [再挤出 3–5 EB, 常规 DRAM 缺口扩大, neg]`,
    renderHtml(data) {
      const steps: any[] = Array.isArray(data?.steps) ? data.steps : [];
      const parts: string[] = [];
      for (const st of steps) {
        if (typeof st === "string" && st.length <= 4) {
          parts.push(`<div class="ibd-op">${escapeHtml(st)}</div>`);
        } else if (st && typeof st === "object" && !Array.isArray(st) && "op" in st && !("val" in st) && !("value" in st)) {
          parts.push(`<div class="ibd-op">${escapeHtml(String(st.op))}</div>`);
        } else {
          const [val, lbl, toneRaw, trailingOp] = Array.isArray(st)
            ? st
            : [st?.val ?? st?.value, st?.label ?? st?.sub, st?.tone, st?.nextOp];
          const tone = normTone(toneRaw);
          parts.push(`<div class="ibd-node${tone !== "neutral" ? ` is-${tone}` : ""}">
            <b>${renderInline(String(val ?? ""))}</b>
            ${lbl ? `<span>${renderInline(String(lbl))}</span>` : ""}
          </div>`);
          if (trailingOp) {
            parts.push(`<div class="ibd-op">${escapeHtml(String(trailingOp))}</div>`);
          }
        }
      }
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-flow">${parts.join("")}</div>`);
    },
  },
  {
    id: "barlist",
    summary: "Tremor/Evidence proportional ranking bars (auto-scales bar widths from numeric scores).",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: "[label, display, score, tone?][]",
        desc: `\`display\` is the printed value; \`score\` (number) sets bar length relative to the largest |score|. \`tone\`: ${TONE_TYPE}.`,
      },
    ],
    example: `title: 26Q3 五大厂 NAND ASP 排行\nunit: 对比 25Q1 涨幅\nitems:\n  - [SK 海力士, "$0.342/GB (4.4×)", 0.342, pos]\n  - [三星 SEC, "$0.285/GB (4.6×)", 0.285]`,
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
          return `<div class="ibd-baritem${cls}" style="--pct:${pct}%;">
            <span>${renderInline(String(p.label ?? ""))}</span>
            <b>${renderInline(String(p.display ?? ""))}</b>
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-barlist">${rows}</div>`);
    },
  },
  {
    id: "catbar",
    summary: "100% segmented mix-shift comparison bars with shared legend.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "categories",
        kind: "list",
        type: "[name, color?][]",
        desc: `Segment legend in stack order. \`color\` is a tone (${TONE_TYPE}) or \`#RRGGBB\`; omitted colors use the theme sequence.`,
      },
      {
        key: "bars",
        kind: "list",
        required: true,
        type: "{ label, values: number[] }[]",
        desc: "One row per bar; `values` align with `categories` and are normalized to 100%. Segments under 14% hide their label.",
      },
    ],
    example: `categories:\n  - [3–5年长协, pos]\n  - [一年期, em]\n  - [季度议价, neutral]\n  - [现货 (<5%), neg]\nbars:\n  - label: 2024A 合约结构\n    values: [4, 13, 79, 4]\n  - label: 2027E 合约结构\n    values: [60, 10, 26, 4]`,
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
              return `<div class="ibd-catseg" style="width:${pct.toFixed(1)}%;background:${col};">${txt}</div>`;
            })
            .join("");
          return `<div class="ibd-catrow">
            <div class="ibd-catlabel">${renderInline(String(b?.label || ""))}</div>
            <div class="ibd-catbar">${segs}</div>
          </div>`;
        })
        .join("");

      const legendHtml = cats.length
        ? `<div class="ibd-catlegend">${cats
            .map((c) => `<span><i class="ibd-catdot" style="background:${c.color};"></i>${escapeHtml(c.name)}</span>`)
            .join("")}</div>`
        : "";

      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-catwrap">${barsHtml}${legendHtml}</div>`);
    },
  },
  {
    id: "matrix",
    summary: "2D sensitivity / clearing heatmap table (`ok:` / `warn:` / `bad:` / `bad!:` cell prefixes).",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "cols", kind: "list", required: true, type: "string[]", desc: "Header row; the first entry labels the row-axis column." },
      {
        key: "rows",
        kind: "list",
        required: true,
        type: "[rowLabel, cell...][]",
        desc: "Cells after the first may start with `ok:`, `warn:` or `bad:` to shade them; add `!` (`bad!:`) to outline the focus cell. Quote prefixed cells.",
      },
    ],
    example: `title: 2027E 出清敏感度矩阵\nunit: 上限 26.6 EB\ncols: [CPU \\ 配存, 冻结 380G, 共识 625G]\nrows:\n  - [保守 52M, "ok: 19.8 EB", "warn: 32.5 EB"]\n  - [基准 64M, "ok: 24.2 EB", "bad!: 39.8 EB"]`,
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
        `<table class="ibd-table ibd-matrix"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
      );
    },
  },
  {
    id: "vs",
    summary: "Side-by-side Bull vs Bear or Old vs New regime contrast matrix.",
    fields: [
      ...EXHIBIT_FIELDS,
      { key: "cols", kind: "list", required: true, type: "string[]", desc: "Header row: dimension column + one column per side." },
      { key: "rows", kind: "list", required: true, type: "[dimension, cell...][]", desc: "Comparison rows. Cells accept inline Markdown and pills." },
    ],
    example: `title: 2028E 多空核心假设对决\ncols: [对比维度, 空头：均值回归, 多头：高位平台]\nrows:\n  - [定价锚, 非长协坍塌倒逼重谈, 50–70% 硬长协锁死底价]\n  - [28E DRAM ASP, "[neg:$6.4/GB]", "[pos:$19.5/GB]"]`,
    renderHtml(data) {
      const cols: string[] = data?.cols || ["维度", "左方", "右方"];
      const rows: any[][] = data?.rows || [];
      const ths = cols
        .map((c, idx) => `<th class="${idx === 0 ? "col-left" : "col-left"}">${renderInline(String(c))}</th>`)
        .join("");
      const trs = rows
        .map((r) => {
          const tds = (r || [])
            .map((c, idx) => `<td class="col-left${idx === 0 ? " ibd-vs-dim" : ""}">${renderInline(String(c ?? ""))}</td>`)
            .join("");
          return `<tr>${tds}</tr>`;
        })
        .join("");
      return renderExhibitWrap(
        data?.title,
        data?.unit,
        `<table class="ibd-table ibd-vs"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
      );
    },
  },
  {
    id: "signposts",
    summary: "Horizontal milestone catalyst & falsification tracker.",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "items",
        kind: "list",
        required: true,
        type: `{ time?, title, rows?: ${KV_ROWS_TYPE} }[]`,
        desc: "Milestone cards, left to right; up to 4 per row.",
      },
    ],
    example: `items:\n  - time: 2026Q4 财报季\n    title: 核查韩日原厂预收款\n    rows:\n      - [多头验证, 合同负债续增, pos]\n      - [空头警示, 现货倒挂扩散, neg]`,
    renderHtml(data) {
      const items: any[] = Array.isArray(data?.items) ? data.items : [];
      const cols = Math.min(4, Math.max(1, items.length));
      const cards = items
        .map((it) => {
          return `<div class="ibd-signpost">
            ${it?.time ? `<div class="ibd-signpost-time">${renderInline(String(it.time))}</div>` : ""}
            <div class="ibd-signpost-title">${renderInline(String(it?.title || ""))}</div>
            ${renderKvRows(it?.rows || [])}
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ibd-signposts cols-${cols}">${cards}</div>`);
    },
  },
];

export function registerBuiltinBlocks(): void {
  for (const b of BUILTIN_BLOCKS) {
    BlockRegistry.register(b);
  }
}
