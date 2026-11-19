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
          return `<div class="ro-cover-kpi">
            <div class="ro-cover-kpi-val${tone !== "neutral" ? ` is-${tone}` : ""}">${renderInline(String(val ?? ""))}</div>
            <div class="ro-cover-kpi-lbl">${renderInline(String(lbl ?? ""))}</div>
          </div>`;
        })
        .join("");

      const metaHtml = meta
        .map((m) => {
          const [k, v] = Array.isArray(m) ? m : [m?.label ?? m?.k, m?.value ?? m?.v];
          return `<div><strong>${escapeHtml(String(k ?? ""))}</strong>：${renderInline(String(v ?? ""))}</div>`;
        })
        .join("");

      return `<div class="ro-cover">
        <div class="ro-cover-top">
          <span>${renderInline(String(data?.kicker || ""))}</span>
          <span>${escapeHtml(String(data?.date || ""))}</span>
        </div>
        <div class="ro-cover-hero">
          <h1>${renderInline(String(data?.title || ""))}</h1>
          ${data?.subtitle ? `<p class="ro-cover-sub">${renderInline(String(data.subtitle))}</p>` : ""}
        </div>
        ${kpis.length ? `<div class="ro-cover-kpis cols-${Math.min(4, Math.max(2, kpis.length))}">${kpiHtml}</div>` : ""}
        ${meta.length ? `<div class="ro-cover-meta">${metaHtml}</div>` : ""}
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
      return `<div class="ro-pillar${toneCls}">
        ${data?.tag ? `<div class="ro-pillar-tag">${renderInline(String(data.tag))}</div>` : ""}
        <div class="ro-pillar-title">${renderInline(String(data?.title || ""))}</div>
        ${
          data?.kpi
            ? `<div class="ro-bigval${toneCls}">
                <div class="ro-bigval-num">${renderInline(String(data.kpi))}</div>
                ${data?.kpiSub ? `<div class="ro-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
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
          return `<div class="ro-bigval${toneCls}">
            <div class="ro-bigval-num">${renderInline(String(val ?? ""))}</div>
            ${sub ? `<div class="ro-bigval-sub">${renderInline(String(sub))}</div>` : ""}
          </div>`;
        })
        .join("");
      return `<div class="ro-kpi-grid cols-${cols}">${cards}</div>`;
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
        ? `<div class="ro-bigval ro-kv-hero${kpiTone !== "neutral" ? ` is-${kpiTone}` : ""}">
            <div class="ro-bigval-num">${renderInline(String(data.kpi))}</div>
            ${data?.kpiSub ? `<div class="ro-bigval-sub">${renderInline(String(data.kpiSub))}</div>` : ""}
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
        `<table class="ro-table ro-matrix"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`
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
          return `<div class="ro-signpost">
            ${it?.time ? `<div class="ro-signpost-time">${renderInline(String(it.time))}</div>` : ""}
            <div class="ro-signpost-title">${renderInline(String(it?.title || ""))}</div>
            ${renderKvRows(it?.rows || [])}
          </div>`;
        })
        .join("");
      return renderExhibitWrap(data?.title, data?.unit, `<div class="ro-signposts cols-${cols}">${cards}</div>`);
    },
  },
  {
    id: "section",
    summary: "Full-bleed chapter divider with part number, headline, subtitle, and optional preview points (use with `@layout: section`).",
    fields: [
      { key: "number", kind: "string", type: "string", desc: "Chapter badge, e.g. `01`, `PART 02`, or `APPENDIX`." },
      { key: "title", kind: "string", type: "string", required: true, desc: "Chapter headline." },
      { key: "subtitle", kind: "string", type: "string", desc: "One-line scope or core judgment of this chapter." },
      {
        key: "points",
        kind: "list",
        type: "[label, summary?][]",
        desc: "Optional 2–4 chapter roadmap items shown in a bottom hairline strip.",
      },
    ],
    example: `number: PART 02\ntitle: 供给约束与资本开支兑现度\nsubtitle: 晶圆产能爬坡周期决定 2027E 缺口无法靠短期扩产抹平\npoints:\n  - [01 · 洁净室瓶颈, 绿地晶圆厂从动工到满产需 24–30 个月]\n  - [02 · HBM 挤出效应, 单位 Bit 消耗 3× 晶圆面积]`,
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
    summary: "Structured institutional thesis, quote, or risk callout card with tone accent and optional attribution.",
    fields: [
      { key: "tag", kind: "string", type: "string", desc: "Small uppercase tag, e.g. `管理层原话`, `核心风险`, `关键假设`." },
      { key: "title", kind: "string", type: "string", desc: "Optional bold heading inside the callout." },
      { key: "tone", kind: "string", type: TONE_TYPE, desc: "Left border and tag color. Default `em`." },
      { key: "body", kind: "string", type: "string", desc: "Concise paragraph or quote (inline Markdown supported)." },
      { key: "bullets", kind: "list", type: "string[]", desc: "Optional short anchor bullets." },
      { key: "source", kind: "string", type: "string", desc: "Optional attribution line at bottom right (supports `[[wikilinks]]`)." },
    ],
    example: `tag: 管理层原话\ntone: em\ntitle: 2027E HBM 产能已基本锁定\nbody: "We have already allocated over 90% of our 2027 HBM bit supply under multi-year LTA agreements."\nsource: "[[26Q3 ERC]]"`,
    renderHtml(data) {
      const tone = normTone(data?.tone || "em");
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
    summary: "Vault image or screenshot exhibit (auto-resolved in Obsidian, inlined on HTML/PDF export, verified by Doctor).",
    fields: [
      ...EXHIBIT_FIELDS,
      {
        key: "src",
        kind: "string",
        required: true,
        type: "string",
        desc: "Vault-relative path (e.g. `05 Obsidian/Attachment/chart.png`), attachment filename, `[[file.png]]`, or `https://` URL.",
      },
      { key: "caption", kind: "string", type: "string", desc: "Optional one-line caption below the image." },
      { key: "fit", kind: "string", type: "contain | cover", desc: "Image scaling mode. Default `contain`." },
      { key: "height", kind: "number", type: "px", desc: "Image box height override; default auto-fits the slot budget." },
    ],
    example: `title: 封装架构剖面图\nunit: 来源：Hot Chips 2026\nsrc: "https://example.com/diagram.png"\ncaption: CoWoS-L 硅桥互联面积较上一代扩大 1.8×`,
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
