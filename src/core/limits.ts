import type { Diagnostic } from "./types";

export const PAGE_WIDTH_PX = 1280;
export const PAGE_HEIGHT_PX = 720;
/** Sub-pixel rounding allowance before a page counts as overflowing. */
export const OVERFLOW_TOLERANCE_PX = 2;

export interface PageMeasure {
  label: string;
  chromeless: boolean;
  heightPx: number;
  widthPx: number;
  fitStep?: number;
  continuations?: number;
  overflowPx?: number;
  overflowTableRows?: number;
  overflowItems?: number;
  freePx?: number;
  freeTableRows?: number;
}

/**
 * Auto-fit overflowing content pages in place (DOM):
 *   1. Step body/table typography down through discrete steps (data-ro-fit-step="1", "2") with a floor.
 *   2. If a page still exceeds 720px, split trailing splittable blocks/rows onto full-width
 *      continuation pages (repeating header & footer, repeating table thead), labeling `P5 (1/2)`, `P5 (2/2)`.
 *
 * Self-contained so Doctor and standalone HTML exports can serialize it via `.toString()`.
 */
export function fitPages(root: ParentNode): { label: string; fitStep: number; continuations: number }[] {
  const MAX_H = 722;
  const FOOTER_RESERVE = 40;
  const MAX_CONT = 4;
  const reports: { label: string; fitStep: number; continuations: number }[] = [];

  const measureSec = (sec: HTMLElement): number => {
    const chromeless = sec.classList.contains("is-chromeless");
    const prevH = sec.style.height;
    const prevMin = sec.style.minHeight;
    const prevOv = sec.style.overflow;
    sec.style.height = "auto";
    sec.style.minHeight = "0";
    sec.style.overflow = "visible";
    const cs = getComputedStyle(sec);
    const padBottom = chromeless ? 0 : Math.max(34, Math.round(parseFloat(cs.paddingBottom) || FOOTER_RESERVE));
    const secRect = sec.getBoundingClientRect();
    const scale = sec.offsetWidth > 0 ? secRect.width / sec.offsetWidth : 1;
    let maxBottom = 0;
    const parts = chromeless ? ".ro-workspace" : ".ro-header, .ro-workspace, .ro-workspace > .ro-slot, .ro-workspace > .ro-slot > *";
    for (const child of Array.from(sec.querySelectorAll(parts)) as HTMLElement[]) {
      const r = child.getBoundingClientRect();
      if (r.height <= 0) continue;
      maxBottom = Math.max(maxBottom, (r.bottom - secRect.top) / (scale || 1));
    }
    const naturalH = Math.max(sec.offsetHeight, Math.round(chromeless ? maxBottom : maxBottom + padBottom));
    sec.style.height = prevH;
    sec.style.minHeight = prevMin;
    sec.style.overflow = prevOv;
    return naturalH;
  };

  const makeContinuation = (srcShell: HTMLElement, srcSec: HTMLElement, baseLabel: string, partIdx: number): { shell: HTMLElement; sec: HTMLElement; slot: HTMLElement } => {
    const shell = document.createElement("div");
    shell.className = "ro-page-shell";
    const sec = document.createElement("section");
    sec.className = "ro-page is-continuation";
    sec.setAttribute("data-page", `${baseLabel} (${partIdx})`);
    sec.setAttribute("data-origin-page", baseLabel);
    const step = srcSec.getAttribute("data-ro-fit-step");
    if (step) sec.setAttribute("data-ro-fit-step", step);
    const header = srcSec.querySelector(":scope > .ro-header");
    if (header) sec.appendChild(header.cloneNode(true));
    const ws = document.createElement("div");
    ws.className = "ro-workspace ro-layout-single";
    const slot = document.createElement("div");
    slot.className = "ro-slot ro-slot-1";
    ws.appendChild(slot);
    sec.appendChild(ws);
    const footer = srcSec.querySelector(":scope > .ro-footer");
    if (footer) sec.appendChild(footer.cloneNode(true));
    shell.appendChild(sec);
    srcShell.parentNode?.insertBefore(shell, srcShell.nextSibling);
    return { shell, sec, slot };
  };

  const extractOverflowFromSlot = (
    srcSec: HTMLElement,
    targetSlot: HTMLElement
  ): { movedAny: boolean; tableRows: number; otherItems: number } => {
    const slots = Array.from(srcSec.querySelectorAll(":scope > .ro-workspace > .ro-slot")) as HTMLElement[];
    if (!slots.length) return { movedAny: false, tableRows: 0, otherItems: 0 };
    // Pick the slot whose bottom extends furthest down
    let tallest = slots[0];
    let tallestBottom = 0;
    for (const sl of slots) {
      const b = sl.offsetTop + sl.offsetHeight;
      if (b > tallestBottom) {
        tallestBottom = b;
        tallest = sl;
      }
    }
    const movedNodes: HTMLElement[] = [];
    let tableRows = 0;
    let otherItems = 0;
    const popOne = (): boolean => {
      // 1. Try splitting a trailing multi-item container inside the slot (table rows, analysis/qa/kv items, md blocks)
      const kids = Array.from(tallest.children) as HTMLElement[];
      if (!kids.length) return false;
      const last = kids[kids.length - 1];
      const table = last.matches("table.ro-table") ? last : (last.querySelector("table.ro-table") as HTMLElement | null);
      if (table) {
        const tbody = table.querySelector("tbody");
        const rows = tbody ? (Array.from(tbody.children) as HTMLElement[]) : [];
        if (rows.length > 1) {
          let contTable = targetSlot.querySelector("table.ro-table.is-cont") as HTMLElement | null;
          if (!contTable) {
            contTable = table.cloneNode(false) as HTMLElement;
            contTable.classList.add("is-cont");
            const thead = table.querySelector("thead");
            if (thead) contTable.appendChild(thead.cloneNode(true));
            contTable.appendChild(document.createElement("tbody"));
            targetSlot.insertBefore(contTable, targetSlot.firstChild);
          }
          const contBody = contTable.querySelector("tbody")!;
          const row = rows[rows.length - 1];
          contBody.insertBefore(row, contBody.firstChild);
          tableRows++;
          return true;
        }
      }
      const listContainer =
        last.matches(".ro-analysis, .ro-qa, .ro-kv, .ro-md")
          ? last
          : (last.querySelector(".ro-analysis, .ro-qa, .ro-kv") as HTMLElement | null);
      if (listContainer && listContainer.children.length > 1) {
        const cls = listContainer.className;
        let contBox = targetSlot.querySelector(`.${cls.split(" ")[0]}.is-cont`) as HTMLElement | null;
        if (!contBox) {
          contBox = document.createElement("div");
          contBox.className = `${cls} is-cont`;
          targetSlot.insertBefore(contBox, targetSlot.firstChild);
        }
        const item = listContainer.lastElementChild as HTMLElement;
        contBox.insertBefore(item, contBox.firstChild);
        otherItems++;
        return true;
      }
      if (kids.length > 1) {
        movedNodes.unshift(last);
        targetSlot.insertBefore(last, targetSlot.firstChild);
        otherItems++;
        return true;
      }
      return false;
    };

    let movedAny = false;
    let guard = 0;
    while (measureSec(srcSec) > MAX_H && guard++ < 80) {
      if (!popOne()) break;
      movedAny = true;
    }
    return { movedAny, tableRows, otherItems };
  };

  const originalShells = Array.from(root.querySelectorAll(".ro-page-shell")) as HTMLElement[];
  for (const shell of originalShells) {
    const sec = shell.querySelector("section.ro-page") as HTMLElement | null;
    if (!sec || sec.classList.contains("is-chromeless")) continue;
    const baseLabel = sec.getAttribute("data-page") || "P";
    let fitStep = 0;
    let continuations = 0;
    let overflowPx = 0;
    let overflowTableRows = 0;
    let overflowItems = 0;

    if (measureSec(sec) > MAX_H) {
      for (const step of [1, 2]) {
        sec.setAttribute("data-ro-fit-step", String(step));
        fitStep = step;
        if (measureSec(sec) <= MAX_H) break;
      }
    }

    const preSplitH = measureSec(sec);
    if (preSplitH > MAX_H) {
      overflowPx = Math.max(0, preSplitH - 720);
      const chain: { shell: HTMLElement; sec: HTMLElement }[] = [{ shell, sec }];
      let cur = chain[0];
      while (measureSec(cur.sec) > MAX_H && continuations < MAX_CONT) {
        const next = makeContinuation(cur.shell, cur.sec, baseLabel, continuations + 2);
        const res = extractOverflowFromSlot(cur.sec, next.slot);
        if (!res.movedAny) {
          next.shell.remove();
          break;
        }
        continuations++;
        if (cur === chain[0]) {
          overflowTableRows += res.tableRows;
          overflowItems += res.otherItems;
        }
        chain.push({ shell: next.shell, sec: next.sec });
        cur = next;
      }
      if (continuations > 0) {
        const totalParts = chain.length;
        chain.forEach((item, idx) => {
          item.sec.setAttribute("data-page", `${baseLabel} (${idx + 1}/${totalParts})`);
        });
      }
    }

    if (fitStep > 0 || continuations > 0) {
      sec.setAttribute("data-ro-fit-report", `${fitStep}:${continuations}:${overflowPx}:${overflowTableRows}:${overflowItems}`);
      reports.push({ label: baseLabel, fitStep, continuations });
    }
  }

  // Re-index all shells and page numbers cleanly if any continuation pages were added
  const allShells = Array.from(root.querySelectorAll(".ro-page-shell")) as HTMLElement[];
  const total = allShells.length;
  allShells.forEach((sh, i) => {
    sh.setAttribute("data-index", String(i));
    const sec = sh.querySelector("section.ro-page");
    if (sec) {
      sec.setAttribute("data-index", String(i));
      const pn = sec.querySelector(".ro-pagenum");
      if (pn) pn.textContent = `${i + 1} / ${total}`;
    }
  });

  return reports;
}

/**
 * Measure the natural content size of every rendered `section.ro-page` under `root`.
 *
 * Shared by the Obsidian view and the CLI Doctor so both apply one rule. Doctor serializes
 * this function with `Function.prototype.toString()` and runs it inside Obsidian, so it must
 * stay self-contained: no references to imports or module-level identifiers.
 */
export function measurePages(root: ParentNode): PageMeasure[] {
  const FOOTER_RESERVE = 40;
  const out: PageMeasure[] = [];
  const sections = Array.from(root.querySelectorAll("section.ro-page")) as HTMLElement[];
  for (const sec of sections) {
    const chromeless = sec.classList.contains("is-chromeless");
    const prevHeight = sec.style.height;
    const prevMin = sec.style.minHeight;
    const prevOv = sec.style.overflow;
    sec.style.height = "auto";
    sec.style.minHeight = "0";
    sec.style.overflow = "visible";
    const cs = getComputedStyle(sec);
    const padBottom = chromeless ? 0 : Math.max(34, Math.round(parseFloat(cs.paddingBottom) || FOOTER_RESERVE));
    const secRect = sec.getBoundingClientRect();
    const scale = sec.offsetWidth > 0 ? secRect.width / sec.offsetWidth : 1;
    let maxBottom = 0;
    const parts = chromeless ? ".ro-workspace" : ".ro-header, .ro-workspace, .ro-workspace > .ro-slot, .ro-workspace > .ro-slot > *";
    for (const child of Array.from(sec.querySelectorAll(parts)) as HTMLElement[]) {
      const r = child.getBoundingClientRect();
      if (r.height <= 0) continue;
      maxBottom = Math.max(maxBottom, (r.bottom - secRect.top) / (scale || 1));
    }
    const naturalHeightPx = Math.max(sec.offsetHeight, Math.round(chromeless ? maxBottom : maxBottom + padBottom));
    const widthPx = Math.round(sec.scrollWidth);
    sec.style.height = prevHeight;
    sec.style.minHeight = prevMin;
    sec.style.overflow = prevOv;
    const rep = (sec.getAttribute("data-ro-fit-report") || "").split(":");
    const fitStep = rep[0] ? Number(rep[0]) : 0;
    const continuations = rep[1] ? Number(rep[1]) : 0;
    const overflowPx = rep[2] ? Number(rep[2]) : 0;
    const overflowTableRows = rep[3] ? Number(rep[3]) : 0;
    const overflowItems = rep[4] ? Number(rep[4]) : 0;
    const heightPx = Math.max(720, naturalHeightPx);
    const freePx =
      continuations > 0 || naturalHeightPx > 720
        ? 0
        : Math.max(0, 720 - naturalHeightPx);
    const freeTableRows = freePx > 0 ? Math.floor(freePx / 29) : 0;
    out.push({
      label: sec.getAttribute("data-page") || "Page",
      chromeless,
      heightPx,
      widthPx,
      fitStep,
      continuations,
      ...(overflowPx > 0 ? { overflowPx } : {}),
      ...(overflowTableRows > 0 ? { overflowTableRows } : {}),
      ...(overflowItems > 0 ? { overflowItems } : {}),
      freePx,
      freeTableRows,
    });
  }
  return out;
}

/** Convert page measurements into overflow diagnostics (ERROR on auto-continuation split or remaining overflow, INFO for mild typography step-down). */
export function overflowDiagnostics(measures: PageMeasure[]): Diagnostic[] {
  const diags: Diagnostic[] = [];
  for (const m of measures) {
    if (m.continuations && m.continuations > 0) {
      const totalPages = m.continuations + 1;
      const overPx = m.overflowPx && m.overflowPx > 0 ? m.overflowPx : 0;
      const tRows = m.overflowTableRows || 0;
      const oItems = m.overflowItems || 0;
      const overTag = overPx > 0 ? ` by +${overPx}px` : "";
      let detail = "";
      let fix = "Split this page manually into separate logical pages, tighten copy/table rows, or reduce chart/image height so each page fits cleanly on one 1280×720 canvas.";
      if (tRows > 0) {
        const extra = oItems > 0 ? ` + ${oItems} item(s)` : "";
        detail = ` (${tRows} table row(s)${extra} pushed onto continuation page)`;
        fix = `Trim or consolidate at least ${tRows} table row(s)${overPx > 0 ? ` (~${overPx}px)` : ""} on this page (or tighten text/chart height above by ~${overPx || tRows * 29}px), or split into ${totalPages} logical pages.`;
      } else if (oItems > 0) {
        const approxLines = overPx > 0 ? ` / ~${Math.ceil(overPx / 24)} lines` : "";
        detail = ` (${oItems} trailing item(s) pushed onto continuation page)`;
        fix = `Trim at least ${oItems} item(s)${overPx > 0 ? ` (~${overPx}px${approxLines})` : ""} on this page, or split into ${totalPages} logical pages.`;
      } else if (overPx > 0) {
        fix = `Trim ~${overPx}px (~${Math.ceil(overPx / 29)} table rows or ~${Math.ceil(overPx / 24)} lines) on this page, or split into ${totalPages} logical pages.`;
      }
      diags.push({
        severity: "ERROR",
        code: "PAGE_CONTINUED",
        location: m.label,
        message: `Single page overflowed${overTag}${detail} and was auto-split into ${totalPages} continuation pages (1/${totalPages}..${totalPages}/${totalPages}).`,
        fix,
      });
    } else if (m.fitStep && m.fitStep > 0 && m.heightPx <= PAGE_HEIGHT_PX + OVERFLOW_TOLERANCE_PX) {
      diags.push({
        severity: "INFO",
        code: "PAGE_AUTO_SHRUNK",
        location: m.label,
        message: `Body typography stepped down (level ${m.fitStep}) to fit within ${PAGE_HEIGHT_PX}px.`,
        fix: "No action required; optionally switch to a layout with a larger slot.",
      });
    }
    if (m.heightPx > PAGE_HEIGHT_PX + OVERFLOW_TOLERANCE_PX) {
      const over = m.heightPx - PAGE_HEIGHT_PX;
      diags.push({
        severity: "ERROR",
        code: "PAGE_OVERFLOW_Y",
        location: m.label,
        message: `Page content still reaches ${m.heightPx}px (+${over}px over ${PAGE_HEIGHT_PX}px) after auto-fit.`,
        fix: `Trim ~${over + 8}px (about ${Math.ceil(over / 29)} table rows, ${Math.ceil(over / 24)} body lines, or chart/image \`height\`), or use a layout with a taller slot.`,
      });
    }
    if (m.widthPx > PAGE_WIDTH_PX + OVERFLOW_TOLERANCE_PX) {
      diags.push({
        severity: "ERROR",
        code: "PAGE_OVERFLOW_X",
        location: m.label,
        message: `Page content width reaches ${m.widthPx}px (+${m.widthPx - PAGE_WIDTH_PX}px over ${PAGE_WIDTH_PX}px).`,
        fix: "Use a layout with a wider slot, or add `[wrap]` / `[w:XX%]` column markers on wide tables.",
      });
    }
  }
  return diags;
}
