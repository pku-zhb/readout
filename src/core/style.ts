import { LayoutRegistry } from "./registries";
import type { DeckAST, Diagnostic } from "./types";

/**
 * Writing-style preferences. Not part of the DSL contract: they come from the user's
 * authoring guide (`authoring/lint.json` in the obsidian-slides skill) and only produce WARNs.
 */
export interface StyleRules {
  /** Content slides (non-chromeless layouts) must have a `## ` title. */
  requireActionTitle?: boolean;
  /** Max width of one Markdown bullet; CJK chars count 1, other chars 0.55. */
  maxBulletWidth?: number;
  /** Phrases that must not appear in titles, takeaways, Markdown, or block text. */
  bannedPhrases?: string[];
}

export const STYLE_RULE_KEYS = ["requireActionTitle", "maxBulletWidth", "bannedPhrases"] as const;

export function textWidth(s: string): number {
  let w = 0;
  for (const ch of s) w += ch.charCodeAt(0) > 127 ? 1 : 0.55;
  return w;
}

export function lintStyle(deck: DeckAST, rules: StyleRules): Diagnostic[] {
  const diags: Diagnostic[] = [];
  const banned = (rules.bannedPhrases || []).filter(Boolean);

  const scanBanned = (text: string | undefined, location: string) => {
    if (!text) return;
    for (const word of banned) {
      if (text.includes(word)) {
        diags.push({
          severity: "WARN",
          code: "STYLE_BANNED_PHRASE",
          location,
          message: `Contains banned phrase 「${word}」.`,
          fix: "Rewrite in plain research-report language.",
        });
      }
    }
  };

  for (const sl of deck.slides) {
    const layout = LayoutRegistry.get(sl.layoutId);
    if (rules.requireActionTitle && layout && !layout.chromeless && !sl.title) {
      diags.push({
        severity: "WARN",
        code: "STYLE_MISSING_TITLE",
        location: `${sl.label} (L${sl.startLine})`,
        message: "Content slide has no `## ` title.",
        fix: "Add a `## ` line stating the slide's conclusion.",
      });
    }
    scanBanned(sl.title, `${sl.label} title`);
    scanBanned(sl.subtitle, `${sl.label} subtitle`);
    scanBanned(sl.takeaway?.text, `${sl.label} @takeaway`);

    sl.slots.forEach((items, sIdx) => {
      for (const it of items) {
        const loc = `${sl.label} S${sIdx + 1} (L${it.line})`;
        if (it.kind === "markdown") {
          scanBanned(it.raw, loc);
          if (rules.maxBulletWidth) {
            for (const ln of it.raw.split("\n")) {
              const bm = /^[-*]\s+(.+)$/.exec(ln.trim());
              if (!bm) continue;
              const plain = bm[1].replace(/\*\*|\*|\[[^\]]+\]/g, "");
              const w = textWidth(plain);
              if (w > rules.maxBulletWidth) {
                diags.push({
                  severity: "WARN",
                  code: "STYLE_BULLET_TOO_LONG",
                  location: loc,
                  message: `Bullet is ${Math.round(w)} chars wide (limit ${rules.maxBulletWidth}).`,
                  fix: "Condense the bullet or move the content into a block.",
                });
                break;
              }
            }
          }
        } else if (it.kind === "block") {
          scanBanned(it.rawYaml, loc);
        }
      }
    });
  }
  return diags;
}
