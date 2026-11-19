import YAML from "yaml";
import { registerBuiltinBlocks } from "./blocks";
import { registerBuiltinCharts } from "./charts";
import { inferDefaultLayout, registerBuiltinLayouts } from "./layouts";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import { registerBuiltinThemes } from "./themes";
import type { DeckAST, Diagnostic, SlideAST, SlotItem, Tone } from "./types";

let bootstrapped = false;
export function ensureBuiltinsRegistered(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  registerBuiltinThemes();
  registerBuiltinLayouts();
  registerBuiltinBlocks();
  registerBuiltinCharts();
}

const BANNED_METAPHORS = [
  "裂痕", "冰山", "阵痛", "三级跳", "真相", "之谜",
  "潜台词", "跨期落笔", "孤岛", "手术", "调节阀",
];

function parseTone(raw?: string): Tone {
  if (!raw) return "neutral";
  const s = raw.toLowerCase().trim();
  if (s === "neg" || s === "bad" || s === "red" || s === "alert") return "neg";
  if (s === "pos" || s === "ok" || s === "teal") return "pos";
  if (s === "warn" || s === "amber") return "warn";
  if (s === "em" || s === "cobalt" || s === "blue") return "em";
  return "neutral";
}

function normalizeFlowTupleLine(line: string): string {
  const m = /^([ \t]*-\s*)\[(.*)\][ \t]*$/.exec(line);
  if (!m) return line;
  const [, prefix, inner] = m;
  // Leave lines containing explicit `{...}` objects to standard YAML
  if (inner.includes("{") || inner.includes("}")) return line;

  // Split top-level comma-separated items while respecting quotes and `[[...]]`
  const items: string[] = [];
  let cur = "";
  let quote: string | null = null;
  let sqDepth = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quote) {
      cur += ch;
      if (ch === quote && inner[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "[") {
      sqDepth++;
      cur += ch;
      continue;
    }
    if (ch === "]" && sqDepth > 0) {
      sqDepth--;
      cur += ch;
      continue;
    }
    if (ch === "," && sqDepth === 0) {
      items.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  items.push(cur.trim());

  const safeItems = items.map((it) => {
    if (!it) return '""';
    if ((it.startsWith('"') && it.endsWith('"')) || (it.startsWith("'") && it.endsWith("'"))) return it;
    if (/^(?:true|false|null|-?\d+(?:\.\d+)?)$/i.test(it)) return it;
    if (/[:\[\]%@&*#|>!]/.test(it)) {
      return JSON.stringify(it);
    }
    return it;
  });

  return `${prefix}[${safeItems.join(", ")}]`;
}

function parseAgentYaml(rawYaml: string): any {
  const normalized = rawYaml
    .split("\n")
    .map((ln) => normalizeFlowTupleLine(ln))
    .join("\n");
  return YAML.parse(normalized) ?? {};
}

function defaultTagForTone(tone: Tone): string {
  if (tone === "neg") return "风险 / 瓶颈";
  if (tone === "pos") return "核心验证";
  if (tone === "warn") return "关键观察";
  return "核心推论";
}

export function parseDeck(rawMarkdown: string): DeckAST {
  ensureBuiltinsRegistered();
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  let frontmatter: Record<string, any> = {};
  let body = normalized;
  let bodyStartLine = 1;

  const fmMatch = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(normalized);
  if (fmMatch) {
    try {
      frontmatter = YAML.parse(fmMatch[1]) || {};
    } catch {
      frontmatter = {};
    }
    body = normalized.slice(fmMatch[0].length);
    bodyStartLine = fmMatch[0].split("\n").length;
  }

  // Split slides on standalone `---` outside fenced code blocks
  const lines = body.split("\n");
  const rawSlides: { text: string; startLine: number }[] = [];
  let curLines: string[] = [];
  let curStart = bodyStartLine;
  let fenceMarker: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const fMatch = /^([ \t]*)(`{3,}|~{3,})/.exec(ln);
    if (fMatch) {
      const marker = fMatch[2][0].repeat(fMatch[2].length);
      if (!fenceMarker) fenceMarker = marker;
      else if (ln.trim().startsWith(fenceMarker[0].repeat(fenceMarker.length)) && ln.trim().replace(/[`~]/g, "") === "") {
        fenceMarker = null;
      }
    }
    if (!fenceMarker && ln.trim() === "---") {
      if (curLines.join("\n").trim().length > 0 || rawSlides.length > 0) {
        rawSlides.push({ text: curLines.join("\n"), startLine: curStart });
      }
      curLines = [];
      curStart = bodyStartLine + i + 1;
      continue;
    }
    curLines.push(ln);
  }
  if (curLines.join("\n").trim().length > 0) {
    rawSlides.push({ text: curLines.join("\n"), startLine: curStart });
  }

  const slides: SlideAST[] = rawSlides.map((rs, idx) => parseSlide(rs.text, idx, rs.startLine));

  return {
    frontmatter,
    isDeck: Boolean(frontmatter.deck === true || frontmatter.slides === "ib-deck"),
    themeId: String(frontmatter.theme || "gs-light"),
    aspect: String(frontmatter.aspect || "16:9"),
    slides,
  };
}

function parseSlide(slideText: string, index: number, startLine: number): SlideAST {
  // Strip optional speaker `note:` at bottom
  let mainText = slideText;
  let notes: string | undefined;
  const noteMatch = /\nnote:\s*\n([\s\S]*)$/i.exec(slideText);
  if (noteMatch) {
    mainText = slideText.slice(0, noteMatch.index);
    notes = noteMatch[1].trim();
  }

  const lines = mainText.split("\n");
  let explicitLayout = "";
  let trackerLeft: string | undefined;
  let trackerRight: string | undefined;
  let title: string | undefined;
  let subtitle: string | undefined;
  let takeaway: SlideAST["takeaway"];
  let sourceLeft: string | undefined;
  let sourceRight: string | undefined;

  const contentLines: { text: string; line: number }[] = [];
  let inFence: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const lineNo = startLine + i;
    const trimmed = ln.trim();

    const fm = /^([ \t]*)(`{3,}|~{3,})/.exec(ln);
    if (fm) {
      const m = fm[2];
      if (!inFence) inFence = m;
      else if (trimmed.startsWith(inFence[0].repeat(inFence.length)) && trimmed.replace(/[`~]/g, "") === "") {
        inFence = null;
      }
      contentLines.push({ text: ln, line: lineNo });
      continue;
    }

    if (inFence) {
      contentLines.push({ text: ln, line: lineNo });
      continue;
    }

    // Parse `@directive` lines
    const dirMatch = /^@([a-zA-Z-]+)(?:\[([^\]]+)\])?:\s*(.+)$/.exec(trimmed);
    if (dirMatch) {
      const [, rawKey, bracketArg, val] = dirMatch;
      const key = rawKey.toLowerCase();
      if (key === "layout") {
        explicitLayout = val.trim();
        continue;
      }
      if (key === "tracker") {
        const parts = val.split("|").map((s) => s.trim());
        trackerLeft = parts[0];
        trackerRight = parts[1];
        continue;
      }
      if (key === "subtitle") {
        subtitle = val.trim();
        continue;
      }
      if (key === "source") {
        const parts = val.split("|").map((s) => s.trim());
        sourceLeft = parts[0];
        sourceRight = parts[1];
        continue;
      }
      if (key === "takeaway" || key === "sowhat") {
        let tone: Tone = "neutral";
        let customTag = "";
        if (bracketArg) {
          const bParts = bracketArg.split("|").map((s) => s.trim());
          const maybeTone = parseTone(bParts[0]);
          if (maybeTone !== "neutral" || ["neutral"].includes(bParts[0].toLowerCase())) {
            tone = maybeTone;
            customTag = bParts[1] || "";
          } else {
            customTag = bParts[0];
          }
        }
        takeaway = {
          tone,
          tag: customTag || defaultTagForTone(tone),
          text: val.trim(),
        };
        continue;
      }
    }

    // Capture top-level `## Action Title` as the slide's canonical header (before any `+++`)
    if (!title && contentLines.every((c) => c.text.trim() === "") && /^##\s+(.+)$/.test(trimmed)) {
      title = trimmed.replace(/^##\s+/, "").trim();
      continue;
    }

    contentLines.push({ text: ln, line: lineNo });
  }

  // Split contentLines into slots via standalone `+++` outside fences
  const rawSlots: { text: string; line: number }[][] = [[]];
  let slotFence: string | null = null;
  for (const item of contentLines) {
    const trimmed = item.text.trim();
    const fm = /^([ \t]*)(`{3,}|~{3,})/.exec(item.text);
    if (fm) {
      if (!slotFence) slotFence = fm[2];
      else if (trimmed.startsWith(slotFence[0].repeat(slotFence.length)) && trimmed.replace(/[`~]/g, "") === "") {
        slotFence = null;
      }
    }
    if (!slotFence && trimmed === "+++") {
      rawSlots.push([]);
      continue;
    }
    rawSlots[rawSlots.length - 1].push(item);
  }

  const slots: SlotItem[][] = rawSlots.map((slotLines) => parseSlotItems(slotLines));
  const hasCoverBlock = slots.some((sl) => sl.some((it) => it.kind === "block" && it.blockType === "cover"));
  const layoutId = explicitLayout || inferDefaultLayout(slots.length, index === 0, hasCoverBlock);

  return {
    index,
    label: `P${index + 1}`,
    startLine,
    layoutId,
    explicitLayout: Boolean(explicitLayout),
    trackerLeft,
    trackerRight,
    title,
    subtitle,
    takeaway,
    sourceLeft,
    sourceRight,
    notes,
    slots,
  };
}

function parseSlotItems(lines: { text: string; line: number }[]): SlotItem[] {
  const items: SlotItem[] = [];
  let mdBuf: string[] = [];
  let mdStart = lines[0]?.line || 1;

  const flushMd = () => {
    const joined = mdBuf.join("\n").trim();
    if (joined) items.push({ kind: "markdown", raw: joined, line: mdStart });
    mdBuf = [];
  };

  let i = 0;
  while (i < lines.length) {
    const ln = lines[i].text;
    const fenceOpen = /^[ \t]*(`{3,}|~{3,})([^\n]*)$/.exec(ln);
    if (fenceOpen) {
      const marker = fenceOpen[1];
      const info = fenceOpen[2].trim();
      const blockMatch = /^(?:block:|ib-)([a-zA-Z0-9_-]+)$/i.exec(info);
      const chartMatch = /^(?:chart:)([a-zA-Z0-9_-]+)$/i.exec(info);
      const rawPlotly = /^plotly$/i.test(info);

      if (blockMatch || chartMatch || rawPlotly) {
        flushMd();
        const blockStartLine = lines[i].line;
        i++;
        const inner: string[] = [];
        while (i < lines.length) {
          const cur = lines[i].text.trim();
          if (cur.startsWith(marker[0].repeat(marker.length)) && cur.replace(/[`~]/g, "") === "") {
            i++;
            break;
          }
          inner.push(lines[i].text);
          i++;
        }
        const rawYaml = inner.join("\n");
        let parsed: any = null;
        let parseError: string | undefined;
        try {
          parsed = parseAgentYaml(rawYaml);
        } catch (err: any) {
          parseError = err?.message ? String(err.message).split("\n")[0] : String(err);
        }

        if (blockMatch) {
          items.push({
            kind: "block",
            blockType: blockMatch[1].toLowerCase(),
            rawYaml,
            parsed,
            parseError,
            line: blockStartLine,
          });
        } else {
          const cType = rawPlotly ? "plotly" : chartMatch![1].toLowerCase();
          items.push({
            kind: "chart",
            chartType: cType,
            rawYaml,
            parsed,
            parseError,
            line: blockStartLine,
          });
        }
        mdStart = lines[i]?.line || blockStartLine;
        continue;
      }
    }

    if (mdBuf.length === 0) mdStart = lines[i].line;
    mdBuf.push(ln);
    i++;
  }
  flushMd();
  return items;
}

export function validateDeck(deck: DeckAST): Diagnostic[] {
  ensureBuiltinsRegistered();
  const diags: Diagnostic[] = [];

  if (!deck.isDeck) {
    diags.push({
      severity: "WARN",
      code: "MISSING_DECK_FLAG",
      location: "Frontmatter",
      message: "Frontmatter does not set `deck: true`; Obsidian will open this file as a regular note instead of IB Deck view.",
      fix: "Add `deck: true` to YAML frontmatter.",
    });
  }

  if (!ThemeRegistry.has(deck.themeId)) {
    diags.push({
      severity: "ERROR",
      code: "UNKNOWN_THEME",
      location: "Frontmatter",
      message: `Unknown theme identifier \`${deck.themeId}\`.`,
      fix: `Use a registered theme ID: ${ThemeRegistry.ids().join(", ")}.`,
    });
  }

  for (const sl of deck.slides) {
    const layout = LayoutRegistry.get(sl.layoutId);
    if (!layout) {
      diags.push({
        severity: "ERROR",
        code: "UNKNOWN_LAYOUT",
        location: `${sl.label} (L${sl.startLine})`,
        message: `Unknown layout identifier \`@layout: ${sl.layoutId}\`.`,
        fix: `Use a registered layout ID: ${LayoutRegistry.ids().join(", ")}.`,
      });
    } else if (sl.slots.length > layout.slots) {
      diags.push({
        severity: "ERROR",
        code: "SLOT_COUNT_OVERFLOW",
        location: `${sl.label} (L${sl.startLine})`,
        message: `Layout \`${layout.id}\` accepts ${layout.slots} slot(s), but slide defines ${sl.slots.length} \`+++\` slots.`,
        fix: `Remove extra \`+++\` divider or switch \`@layout\` to a ${sl.slots.length}-slot layout.`,
      });
    }

    if (layout && !layout.chromeless && !sl.title) {
      diags.push({
        severity: "WARN",
        code: "MISSING_ACTION_TITLE",
        location: `${sl.label} (L${sl.startLine})`,
        message: "Content slide has no `## Action Title` conclusion heading.",
        fix: "Add `## <Direct conclusion statement>` at the top of the slide.",
      });
    }

    // Check banned metaphors in title / takeaway
    for (const txt of [sl.title, sl.takeaway?.text]) {
      if (!txt) continue;
      for (const word of BANNED_METAPHORS) {
        if (txt.includes(word)) {
          diags.push({
            severity: "WARN",
            code: "BANNED_METAPHOR",
            location: sl.label,
            message: `Found dramatic media phrasing 「${word}」.`,
            fix: "Rewrite in plain institutional research language.",
          });
        }
      }
    }

    sl.slots.forEach((slotItems, sIdx) => {
      const locBase = `${sl.label} S${sIdx + 1}`;
      for (const it of slotItems) {
        if (it.kind === "markdown") {
          for (const word of BANNED_METAPHORS) {
            if (it.raw.includes(word)) {
              diags.push({
                severity: "WARN",
                code: "BANNED_METAPHOR",
                location: `${locBase} (L${it.line})`,
                message: `Found dramatic media phrasing 「${word}」.`,
                fix: "Rewrite in plain institutional research language.",
              });
            }
          }
          // Check long prose bullets
          for (const ln of it.raw.split("\n")) {
            const bm = /^[-*]\s+(.+)$/.exec(ln.trim());
            if (bm) {
              const plain = bm[1].replace(/\*\*|\*|\[[^\]]+\]/g, "");
              let w = 0;
              for (const ch of plain) w += ch.charCodeAt(0) > 127 ? 1 : 0.55;
              if (w > 54) {
                diags.push({
                  severity: "WARN",
                  code: "PROSE_BULLET_TOO_LONG",
                  location: `${locBase} (L${it.line})`,
                  message: `Bullet is ${Math.round(w)} CJK-equiv chars; avoid essay prose inside slides.`,
                  fix: "Condense to `**Anchor**：<=32 char phrase` or use `block:kv` / `block:flow` / `block:barlist`.",
                });
                break;
              }
            }
          }
        } else if (it.kind === "block") {
          if (it.parseError) {
            diags.push({
              severity: "ERROR",
              code: "YAML_PARSE_ERROR",
              location: `${locBase} block:${it.blockType} (L${it.line})`,
              message: `YAML parse error: ${it.parseError}`,
              fix: "Quote values containing `: ` or leading `@` / `%` / `$` if needed.",
            });
            continue;
          }
          const spec = BlockRegistry.get(it.blockType);
          if (!spec) {
            diags.push({
              severity: "ERROR",
              code: "UNKNOWN_BLOCK",
              location: `${locBase} (L${it.line})`,
              message: `Unknown semantic block \`block:${it.blockType}\`.`,
              fix: `Available blocks: ${BlockRegistry.ids().join(", ")}.`,
            });
            continue;
          }
          for (const req of spec.requiredKeys || []) {
            if (it.parsed?.[req] === undefined) {
              diags.push({
                severity: "ERROR",
                code: "MISSING_BLOCK_KEY",
                location: `${locBase} block:${it.blockType} (L${it.line})`,
                message: `\`block:${it.blockType}\` requires key \`${req}\`.`,
                fix: `Add \`${req}:\` to this block.`,
              });
            }
          }
        } else if (it.kind === "chart") {
          if (it.parseError) {
            diags.push({
              severity: "ERROR",
              code: "YAML_PARSE_ERROR",
              location: `${locBase} chart:${it.chartType} (L${it.line})`,
              message: `YAML parse error: ${it.parseError}`,
              fix: "Fix YAML indentation or quote special strings.",
            });
            continue;
          }
          const spec = ChartRegistry.get(it.chartType);
          if (!spec) {
            diags.push({
              severity: "ERROR",
              code: "UNKNOWN_CHART",
              location: `${locBase} (L${it.line})`,
              message: `Unknown chart identifier \`chart:${it.chartType}\`.`,
              fix: `Available charts: ${ChartRegistry.ids().join(", ")}.`,
            });
            continue;
          }
          for (const req of spec.requiredKeys || []) {
            if (it.parsed?.[req] === undefined) {
              diags.push({
                severity: "ERROR",
                code: "MISSING_CHART_KEY",
                location: `${locBase} chart:${it.chartType} (L${it.line})`,
                message: `\`chart:${it.chartType}\` requires key \`${req}\`.`,
                fix: `Add \`${req}:\` to this chart block.`,
              });
            }
          }
        }
      }
    });
  }

  return diags;
}
