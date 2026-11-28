import YAML from "yaml";
import { registerBuiltinBlocks } from "./blocks";
import { registerBuiltinCharts } from "./charts";
import { inferDefaultLayout, registerBuiltinLayouts } from "./layouts";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./registries";
import { registerBuiltinThemes } from "./themes";
import type { BlockSpec, ChartSpec, Diagnostic, FieldKind, PageAST, ReadoutAST, SlotItem, Tone } from "./types";

let bootstrapped = false;
export function ensureBuiltinsRegistered(): void {
  if (bootstrapped) return;
  bootstrapped = true;
  registerBuiltinThemes();
  registerBuiltinLayouts();
  registerBuiltinBlocks();
  registerBuiltinCharts();
}

const KNOWN_DIRECTIVES = ["layout", "tracker", "subtitle", "takeaway", "source"];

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

/** Split a directive value on `|` outside `[[wikilink|alias]]`. */
function splitDirectivePipe(val: string): [string, string | undefined] {
  let depth = 0;
  for (let i = 0; i < val.length; i++) {
    if (val[i] === "[" && val[i + 1] === "[") {
      depth++;
      i++;
    } else if (val[i] === "]" && val[i + 1] === "]" && depth > 0) {
      depth--;
      i++;
    } else if (val[i] === "|" && depth === 0) {
      return [val.slice(0, i).trim(), val.slice(i + 1).trim() || undefined];
    }
  }
  return [val.trim(), undefined];
}

export function parseReadout(rawMarkdown: string): ReadoutAST {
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

  // Split pages on standalone `---` outside fenced code blocks
  const lines = body.split("\n");
  const rawPages: { text: string; startLine: number }[] = [];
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
      if (curLines.join("\n").trim().length > 0 || rawPages.length > 0) {
        rawPages.push({ text: curLines.join("\n"), startLine: curStart });
      }
      curLines = [];
      curStart = bodyStartLine + i + 1;
      continue;
    }
    curLines.push(ln);
  }
  if (curLines.join("\n").trim().length > 0) {
    rawPages.push({ text: curLines.join("\n"), startLine: curStart });
  }

  const pages: PageAST[] = rawPages.map((rp, idx) => parsePage(rp.text, idx, rp.startLine));

  return {
    frontmatter,
    isReadout: frontmatter.readout === true,
    themeId: String(frontmatter.theme || "light"),
    aspect: String(frontmatter.aspect || "16:9"),
    pages,
  };
}

function parsePage(pageText: string, index: number, startLine: number): PageAST {
  const lines = pageText.split("\n");
  let pageId: string | undefined;
  let explicitLayout = "";
  let trackerLeft: string | undefined;
  let trackerRight: string | undefined;
  let title: string | undefined;
  let subtitle: string | undefined;
  let takeaway: PageAST["takeaway"];
  let sourceLeft: string | undefined;
  let sourceRight: string | undefined;
  const unknownDirectives: { name: string; line: number }[] = [];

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
      if (key === "id") {
        pageId = val.trim();
        continue;
      }
      if (key === "layout") {
        explicitLayout = val.trim();
        continue;
      }
      if (key === "tracker") {
        [trackerLeft, trackerRight] = splitDirectivePipe(val);
        continue;
      }
      if (key === "subtitle") {
        subtitle = val.trim();
        continue;
      }
      if (key === "source") {
        [sourceLeft, sourceRight] = splitDirectivePipe(val);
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
          tag: customTag,
          text: val.trim(),
        };
        continue;
      }
      unknownDirectives.push({ name: rawKey, line: lineNo });
      continue;
    }

    // Capture top-level `## Action Title` as the page's canonical header (before any `+++`)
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
  const hasSectionBlock = slots.some((sl) => sl.some((it) => it.kind === "block" && it.blockType === "section"));
  const layoutId = explicitLayout || inferDefaultLayout(slots.length, index === 0, hasCoverBlock, hasSectionBlock);

  return {
    index,
    label: `P${index + 1}`,
    startLine,
    pageId,
    layoutId,
    explicitLayout: Boolean(explicitLayout),
    trackerLeft,
    trackerRight,
    title,
    subtitle,
    takeaway,
    sourceLeft,
    sourceRight,
    unknownDirectives: unknownDirectives.length ? unknownDirectives : undefined,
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
      const blockMatch = /^block:([a-zA-Z0-9_-]+)$/i.exec(info);
      const chartMatch = /^chart:([a-zA-Z0-9_-]+)$/i.exec(info);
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

function yamlKind(v: any): string {
  if (v === null || v === undefined) return "null";
  if (Array.isArray(v)) return "list";
  if (typeof v === "object") return "map";
  return typeof v; // string | number | boolean
}

function kindMatches(kind: FieldKind, v: any): boolean {
  const k = yamlKind(v);
  if (kind === "any") return true;
  if (kind === "string") return k === "string" || k === "number" || k === "boolean";
  return k === kind;
}

function requiredOf(spec: BlockSpec | ChartSpec): string[] {
  if (spec.fields) return spec.fields.filter((f) => f.required).map((f) => f.key);
  return spec.requiredKeys || [];
}

/** Validate one `block:` / `chart:` body against its registered field schema. */
function validateFields(
  spec: BlockSpec | ChartSpec,
  ref: string,
  parsed: any,
  location: string,
  diags: Diagnostic[]
): void {
  if (yamlKind(parsed) !== "map") {
    diags.push({
      severity: "ERROR",
      code: "BODY_NOT_MAP",
      location,
      message: `\`${ref}\` body must be a YAML mapping (key: value lines).`,
      fix: "Write the body as `key: value` lines; see the DSL reference for this component.",
    });
    return;
  }
  const missingCode = ref.startsWith("block:") ? "MISSING_BLOCK_KEY" : "MISSING_CHART_KEY";
  for (const req of requiredOf(spec)) {
    if (parsed[req] === undefined || parsed[req] === null) {
      diags.push({
        severity: "ERROR",
        code: missingCode,
        location,
        message: `\`${ref}\` requires key \`${req}\`.`,
        fix: `Add \`${req}:\` to this ${ref.split(":")[0]}.`,
      });
    }
  }
  if (!spec.fields) return;
  const byKey = new Map(spec.fields.map((f) => [f.key, f]));
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "id") {
      if (value !== null && value !== undefined && typeof value !== "string") {
        diags.push({
          severity: "ERROR",
          code: "FIELD_TYPE",
          location,
          message: `\`${ref}\` key \`id\` must be string, got ${yamlKind(value)}.`,
          fix: "Rewrite `id` as a short stable string slug.",
        });
      }
      continue;
    }
    const field = byKey.get(key);
    if (!field) {
      diags.push({
        severity: "ERROR",
        code: "UNKNOWN_FIELD",
        location,
        message: `\`${ref}\` has no key \`${key}\`.`,
        fix: `Use only documented keys: ${spec.fields.map((f) => f.key).join(", ")}.`,
      });
      continue;
    }
    if (value !== null && value !== undefined && !kindMatches(field.kind, value)) {
      diags.push({
        severity: "ERROR",
        code: "FIELD_TYPE",
        location,
        message: `\`${ref}\` key \`${key}\` must be ${field.kind} (${field.type}), got ${yamlKind(value)}.`,
        fix: `Rewrite \`${key}\` as ${field.type}.`,
      });
    }
  }
}

/**
 * Strict DSL validation: contract violations of the documented syntax.
 */
export function validateReadout(readout: ReadoutAST): Diagnostic[] {
  ensureBuiltinsRegistered();
  const diags: Diagnostic[] = [];

  if (!readout.isReadout) {
    diags.push({
      severity: "ERROR",
      code: "MISSING_READOUT_FLAG",
      location: "Frontmatter",
      message: "Frontmatter does not set `readout: true`; Obsidian will open this file as a regular note.",
      fix: "Add `readout: true` to YAML frontmatter.",
    });
  }

  if (readout.frontmatter.chartEngine !== undefined && !["echarts", "plotly"].includes(readout.frontmatter.chartEngine)) {
    diags.push({severity: "ERROR", code: "UNKNOWN_CHART_ENGINE", location: "Frontmatter",
      message: "Unknown chartEngine.", fix: "Use echarts or plotly."});
  }

  if (!ThemeRegistry.has(readout.themeId)) {
    diags.push({
      severity: "ERROR",
      code: "UNKNOWN_THEME",
      location: "Frontmatter",
      message: `Unknown theme identifier \`${readout.themeId}\`.`,
      fix: `Use a registered theme ID: ${ThemeRegistry.ids().join(", ")}.`,
    });
  }

  for (const pg of readout.pages) {
    for (const d of pg.unknownDirectives || []) {
      diags.push({
        severity: "ERROR",
        code: "UNKNOWN_DIRECTIVE",
        location: `${pg.label} (L${d.line})`,
        message: `Unknown directive \`@${d.name}:\`; the line is not rendered.`,
        fix: `Use one of: ${KNOWN_DIRECTIVES.map((k) => `@${k}`).join(", ")}.`,
      });
    }

    const layout = LayoutRegistry.get(pg.layoutId);
    if (!layout) {
      diags.push({
        severity: "ERROR",
        code: "UNKNOWN_LAYOUT",
        location: `${pg.label} (L${pg.startLine})`,
        message: `Unknown layout identifier \`@layout: ${pg.layoutId}\`.`,
        fix: `Use a registered layout ID: ${LayoutRegistry.ids().join(", ")}.`,
      });
    } else if (pg.slots.length > layout.slots) {
      diags.push({
        severity: "ERROR",
        code: "SLOT_COUNT_OVERFLOW",
        location: `${pg.label} (L${pg.startLine})`,
        message: `Layout \`${layout.id}\` accepts ${layout.slots} slot(s), but page defines ${pg.slots.length} \`+++\` slots; extra slots are dropped.`,
        fix: `Remove extra \`+++\` divider or switch \`@layout\` to a ${pg.slots.length}-slot layout.`,
      });
    }

    pg.slots.forEach((slotItems, sIdx) => {
      const locBase = `${pg.label} S${sIdx + 1}`;
      for (const it of slotItems) {
        if (it.kind === "markdown") continue;
        const ref = it.kind === "block" ? `block:${it.blockType}` : `chart:${it.chartType}`;
        const location = `${locBase} ${ref} (L${it.line})`;
        if (it.parseError) {
          diags.push({
            severity: "ERROR",
            code: "YAML_PARSE_ERROR",
            location,
            message: `YAML parse error: ${it.parseError}`,
            fix: "Fix indentation, or quote values containing `: `, `#`, or a leading `@` / `%` / `$` / `[`.",
          });
          continue;
        }
        if (it.kind === "block") {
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
          validateFields(spec, ref, it.parsed, location, diags);
        } else {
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
          validateFields(spec, ref, it.parsed, location, diags);
        }
      }
    });
  }

  return diags;
}
