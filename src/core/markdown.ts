/**
 * Institutional Markdown & Inline Formatter for Readout.
 * - Immune to `$14.5/GB` currency false-positives.
 * - Supports pure-text semantic pill syntax: `[pos:Text]`, `[neg:Text]`, `[warn:Text]`, `[em:Text]`, `[navy:Text]`.
 * - Supports Obsidian wikilinks: `[[Note Name]]` or `[[Note Path|Display Label]]`.
 * - Supports table row modifiers in first cell: `[total] Label`, `[alert] Label`, `[pos] Label`, `[group] Section`.
 */

export function escapeHtml(raw: string): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderInline(raw: string): string {
  if (!raw) return "";
  // Extract inline code spans first so inner characters are untouched
  const codes: string[] = [];
  let text = String(raw).replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = codes.length;
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return `\x00CODE${idx}\x00`;
  });

  // Allow explicit `<br>` line breaks inside table cells / labels while escaping all other HTML
  text = text.replace(/<br\s*\/?>/gi, "\x00BR\x00");
  text = escapeHtml(text);
  text = text.replace(/\x00BR\x00/g, "<br>");

  // Semantic pills: `[pos:A 级硬锚]`, `[neg:-28%]`, `[warn:待核]`, `[em:重点]`
  text = text.replace(/\[(pos|neg|warn|em|navy):([^\]]+)\]/g, (_m, tone, label) => {
    return `<span class="ro-pill is-${tone}">${label}</span>`;
  });

  // Obsidian wikilinks: `[[target|alias]]` or `[[target]]`
  text = text.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target, alias) => {
    const label = alias || target;
    return `<a href="#" class="ro-wikilink" data-href="${target.trim()}">${label.trim()}</a>`;
  });

  // Standard Markdown links: `[label](url)`
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // Bold & Italic (CJK-friendly boundaries)
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");

  // Restore inline code spans
  text = text.replace(/\x00CODE(\d+)\x00/g, (_m, i) => codes[Number(i)] || "");
  return text;
}

function parseTableCells(rowLine: string): string[] {
  let trimmed = rowLine.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  // Split on unescaped `|` (respecting `[[a|b]]` wikilinks!)
  const out: string[] = [];
  let cur = "";
  let bracketDepth = 0;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === "[" && trimmed[i + 1] === "[") {
      bracketDepth++;
      cur += "[[";
      i++;
    } else if (ch === "]" && trimmed[i + 1] === "]" && bracketDepth > 0) {
      bracketDepth--;
      cur += "]]";
      i++;
    } else if (ch === "\\" && trimmed[i + 1] === "|") {
      cur += "|";
      i++;
    } else if (ch === "|" && bracketDepth === 0) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = parseTableCells(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Headings
    const hm = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hm) {
      const level = hm[1].length;
      html.push(`<h${level} class="ro-md-h${level}">${renderInline(hm[2])}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(?:\*{3,}|_{3,})$/.test(trimmed)) {
      html.push("<hr>");
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      html.push(`<blockquote class="ro-quote">${renderInline(qLines.join(" "))}</blockquote>`);
      continue;
    }

    // GFM Pipe Table (with optional `[span:N]` grouped super-header row above the column header)
    const hasSuperHeader =
      trimmed.includes("|") &&
      i + 2 < lines.length &&
      lines[i + 1].trim().includes("|") &&
      isTableSeparator(lines[i + 2]) &&
      /\[span:\d+\]/i.test(trimmed);

    if (hasSuperHeader || (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))) {
      let superHeadHtml = "";
      if (hasSuperHeader) {
        const superCells = parseTableCells(lines[i]);
        const sth = superCells
          .map((c) => {
            const sm = /^\[span:(\d+)\]\s*(.*)$/i.exec(c);
            if (sm) {
              return `<th colspan="${Number(sm[1])}" class="col-center ro-superhead">${renderInline(sm[2])}</th>`;
            }
            return `<th class="col-left ro-superhead-empty">${renderInline(c)}</th>`;
          })
          .join("");
        superHeadHtml = `<tr class="row-superhead">${sth}</tr>`;
        i++;
      }
      const headers = parseTableCells(lines[i]);
      const aligns = parseTableCells(lines[i + 1]).map((c) => {
        if (c.startsWith(":") && c.endsWith(":")) return "center";
        if (c.endsWith(":")) return "right";
        if (c.startsWith(":")) return "left";
        return "";
      });
      i += 2;
      const rowsHtml: string[] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        const cells = parseTableCells(lines[i]);
        let rowClass = "";
        if (cells.length > 0) {
          const mod = /^\[(total|alert|pos|group|muted)\]\s*(.*)$/i.exec(cells[0]);
          if (mod) {
            const kind = mod[1].toLowerCase();
            rowClass = ` class="row-${kind}"`;
            cells[0] = mod[2];
            if (kind === "group" && cells.slice(1).every((c) => !c)) {
              rowsHtml.push(
                `<tr class="row-group"><td colspan="${headers.length}" class="col-left">${renderInline(cells[0])}</td></tr>`
              );
              i++;
              continue;
            }
          }
        }
        const tds = headers.map((_h, colIdx) => {
          const val = cells[colIdx] ?? "";
          const al = aligns[colIdx] || (colIdx === 0 ? "left" : "right");
          return `<td class="col-${al}">${renderInline(val)}</td>`;
        });
        rowsHtml.push(`<tr${rowClass}>${tds.join("")}</tr>`);
        i++;
      }
      const ths = headers.map((h, colIdx) => {
        const al = aligns[colIdx] || (colIdx === 0 ? "left" : "right");
        return `<th class="col-${al}">${renderInline(h)}</th>`;
      });
      html.push(`<table class="ro-table"><thead>${superHeadHtml}<tr>${ths.join("")}</tr></thead><tbody>${rowsHtml.join("")}</tbody></table>`);
      continue;
    }

    // Unordered or Ordered Lists
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const tag = ordered ? "ol" : "ul";
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = ordered ? /^\d+\.\s+(.+)$/.exec(cur) : /^[-*]\s+(.+)$/.exec(cur);
        if (!m) break;
        items.push(`<li>${renderInline(m[1])}</li>`);
        i++;
      }
      html.push(`<${tag} class="ro-list">${items.join("")}</${tag}>`);
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,4}\s+|[-*]\s+|\d+\.\s+|>)/.test(lines[i].trim()) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    html.push(`<p class="ro-p">${renderInline(pLines.join(" "))}</p>`);
  }

  return html.join("\n");
}
