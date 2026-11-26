import { unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Menu, normalizePath, Notice, TFile, TextFileView, WorkspaceLeaf } from "obsidian";
import { compileReadout, type CompiledReadout, type OutlineEntry } from "../core/compiler";
import { fitPages, measurePages, overflowDiagnostics } from "../core/limits";
import { escapeHtml } from "../core/markdown";
import { parseReadout } from "../core/parser";
import { ThemeRegistry } from "../core/registries";
import type { Diagnostic } from "../core/types";
import type ReadoutPlugin from "../main";
import { buildStandaloneHtml } from "./exporter";
import { drawChart } from "../core/draw";
import { ensureECharts, readEChartsSource } from "./echarts";
import { ensurePlotly, readPlotlySource } from "./plotly";

export const VIEW_TYPE_READOUT = "readout";

function getElectronRemote(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const r = require("@electron/remote");
    if (r?.BrowserWindow) return r;
  } catch {
    // ignore
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const e = require("electron");
    if (e?.remote?.BrowserWindow) return e.remote;
  } catch {
    // ignore
  }
  return null;
}

export class ReadoutView extends TextFileView {
  plugin: ReadoutPlugin;
  navigation = true;
  rawText = "";
  presentMode = false;
  currentPage = 0;
  totalPages = 0;
  themeOverride = "";
  drawerOpen = false;
  outlineOpen = false;
  findOpen = false;

  rootEl!: HTMLElement;
  bodyEl!: HTMLElement;
  outlineEl!: HTMLElement;
  outlineListEl!: HTMLElement;
  outlineHdEl!: HTMLElement;
  stageEl!: HTMLElement;
  drawerEl!: HTMLElement;
  badgeEl!: HTMLElement;
  btnOutline!: HTMLButtonElement;
  btnScroll!: HTMLButtonElement;
  btnPresent!: HTMLButtonElement;
  pagerEl!: HTMLElement;
  pagerTextEl!: HTMLElement;

  findBarEl!: HTMLElement;
  findInputEl!: HTMLInputElement;
  findCountEl!: HTMLElement;
  findHits: HTMLElement[] = [];
  findIdx = -1;

  private outlineEntries: OutlineEntry[] = [];
  private pendingEphemeralState: any = null;
  private pageChangeListeners = new Set<(idx: number) => void>();
  private outlineChangeListeners = new Set<() => void>();
  private loadedECharts: any = null;
  private loadedPlotly: any = null;
  private renderSeq = 0;
  private hasRenderedOnce = false;
  private renderTimer: ReturnType<typeof setTimeout> | null = null;
  private scrollRaf: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private keyHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: ReadoutPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_READOUT;
  }

  getDisplayText(): string {
    return this.file ? `${this.file.basename}` : "Readout";
  }

  getIcon(): string {
    return "book-open";
  }

  getViewData(): string {
    return this.rawText;
  }

  setViewData(data: string, clear: boolean): void {
    this.rawText = data;
    if (clear) {
      this.hasRenderedOnce = false;
      this.currentPage = 0;
    }
    if (!this.hasRenderedOnce) {
      if (this.renderTimer) clearTimeout(this.renderTimer);
      this.renderTimer = null;
      void this.renderReadout();
      return;
    }
    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => {
      this.renderTimer = null;
      void this.renderReadout();
    }, 120);
  }

  clear(): void {
    this.rawText = "";
    this.hasRenderedOnce = false;
    this.purgeCharts();
    if (this.stageEl) this.stageEl.empty();
    if (this.outlineListEl) this.outlineListEl.empty();
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.style.padding = "0";
    this.contentEl.style.overflow = "hidden";

    this.rootEl = this.contentEl.createDiv({ cls: "ro-view-root" });
    this.buildToolbar();
    this.buildFindBar();
    this.drawerEl = this.rootEl.createDiv({ cls: "ro-diag-drawer" });

    this.bodyEl = this.rootEl.createDiv({ cls: "ro-body" });
    this.outlineEl = this.bodyEl.createEl("aside", { cls: "ro-outline" });
    this.outlineHdEl = this.outlineEl.createDiv({ cls: "ro-outline-hd", text: "结论目录" });
    this.outlineListEl = this.outlineEl.createDiv({ cls: "ro-outline-list" });
    this.stageEl = this.bodyEl.createDiv({ cls: "ro-stage" });

    // Delegate wikilink clicks & hover preview
    this.stageEl.addEventListener("click", (evt) => {
      const target = (evt.target as HTMLElement)?.closest(".ro-wikilink") as HTMLElement | null;
      if (target) {
        evt.preventDefault();
        const href = target.getAttribute("data-href");
        if (href) {
          void this.app.workspace.openLinkText(href, this.file?.path || "", evt.metaKey || evt.ctrlKey);
        }
      }
    });

    // Right-click any page for unobtrusive low-frequency actions (copy PNG, export)
    this.stageEl.addEventListener("contextmenu", (evt) => {
      const shell = (evt.target as HTMLElement)?.closest(".ro-page-shell") as HTMLElement | null;
      if (!shell) return;
      evt.preventDefault();
      const idx = Number(shell.getAttribute("data-index") || 0);
      const menu = new Menu();
      menu.addItem((item) =>
        item
          .setTitle(`复制 P${idx + 1} 为高清 PNG`)
          .setIcon("image")
          .onClick(() => void this.copyPagePng(idx))
      );
      menu.addSeparator();
      menu.addItem((item) =>
        item
          .setTitle("导出 PDF")
          .setIcon("file-text")
          .onClick(() => void this.exportPdfFile())
      );
      menu.addItem((item) =>
        item
          .setTitle("导出 HTML")
          .setIcon("code")
          .onClick(() => void this.exportHtmlFile())
      );
      menu.showAtMouseEvent(evt);
    });

    this.stageEl.addEventListener("mouseover", (evt) => {
      const target = (evt.target as HTMLElement)?.closest(".ro-wikilink") as HTMLElement | null;
      if (!target) return;
      const href = target.getAttribute("data-href");
      if (!href) return;
      this.app.workspace.trigger("hover-link", {
        event: evt,
        source: VIEW_TYPE_READOUT,
        hoverParent: this,
        targetEl: target,
        linktext: href,
        sourcePath: this.file?.path || "",
      });
    });

    this.stageEl.addEventListener("scroll", () => {
      if (this.presentMode) return;
      if (this.scrollRaf !== null) return;
      this.scrollRaf = window.requestAnimationFrame(() => {
        this.scrollRaf = null;
        this.syncCurrentPageFromScroll();
      });
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.updateScale();
    });
    this.resizeObserver.observe(this.stageEl);

    this.keyHandler = (e: KeyboardEvent) => {
      if (this.app.workspace.activeLeaf !== this.leaf) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        e.stopPropagation();
        this.openFindBar();
        return;
      }
      if (this.findOpen && e.key === "Escape") {
        e.preventDefault();
        this.closeFindBar();
        return;
      }
      if (!this.presentMode) return;
      if (document.activeElement === this.findInputEl) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        this.goToPage(this.currentPage + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        this.goToPage(this.currentPage - 1);
      } else if (e.key === "Escape") {
        this.setPresentMode(false);
      }
    };
    window.addEventListener("keydown", this.keyHandler, true);
  }

  async onClose(): Promise<void> {
    if (this.renderTimer) clearTimeout(this.renderTimer);
    if (this.scrollRaf !== null) window.cancelAnimationFrame(this.scrollRaf);
    this.resizeObserver?.disconnect();
    if (this.keyHandler) window.removeEventListener("keydown", this.keyHandler, true);
    this.purgeCharts();
  }

  private buildToolbar(): void {
    const bar = this.rootEl.createDiv({ cls: "ro-toolbar" });
    const left = bar.createDiv({ cls: "ro-toolbar-group" });
    const right = bar.createDiv({ cls: "ro-toolbar-group" });

    this.btnOutline = left.createEl("button", { cls: "ro-btn", text: "目录" });
    this.btnOutline.onclick = () => {
      this.setOutlineOpen(!this.outlineOpen, true);
    };

    const modeGroup = left.createDiv({ cls: "ro-segmented" });
    this.btnScroll = modeGroup.createEl("button", { cls: "ro-btn is-active", text: "连读" });
    this.btnPresent = modeGroup.createEl("button", { cls: "ro-btn", text: "单页" });

    this.btnScroll.onclick = () => this.setPresentMode(false);
    this.btnPresent.onclick = () => this.setPresentMode(true);

    this.pagerEl = left.createDiv({ cls: "ro-pager" });
    const btnPrev = this.pagerEl.createEl("button", { cls: "ro-btn ro-btn-icon", text: "‹", attr: { title: "上一页" } });
    this.pagerTextEl = this.pagerEl.createSpan({ cls: "ro-pager-text", text: "1 / 1" });
    const btnNext = this.pagerEl.createEl("button", { cls: "ro-btn ro-btn-icon", text: "›", attr: { title: "下一页" } });
    btnPrev.onclick = () => this.goToPage(this.currentPage - 1);
    btnNext.onclick = () => this.goToPage(this.currentPage + 1);

    const btnFind = left.createEl("button", { cls: "ro-btn", text: "搜索", attr: { title: "页内搜索 (Cmd/Ctrl+F)" } });
    btnFind.onclick = () => (this.findOpen ? this.closeFindBar() : this.openFindBar());

    this.badgeEl = right.createSpan({ cls: "ro-status-badge is-ok", text: "✓", attr: { title: "校验通过" } });
    this.badgeEl.onclick = () => {
      if (!this.drawerEl.innerHTML) return;
      this.drawerOpen = !this.drawerOpen;
      this.drawerEl.classList.toggle("is-open", this.drawerOpen);
    };

    // Theme selector
    const themeSelect = right.createEl("select", { cls: "ro-select", attr: { title: "临时预览其他主题" } });
    themeSelect.createEl("option", { value: "", text: "主题：默认" });
    for (const t of ThemeRegistry.list()) {
      themeSelect.createEl("option", { value: t.id, text: t.id });
    }
    themeSelect.onchange = () => {
      this.themeOverride = themeSelect.value;
      void this.renderReadout();
    };

    const btnCopyPng = right.createEl("button", { cls: "ro-btn", text: "复制当前页", attr: { title: "复制当前阅读页为高清 PNG 到剪贴板" } });
    btnCopyPng.onclick = () => void this.copyPagePng(this.currentPage);

    const btnExportHtml = right.createEl("button", { cls: "ro-btn", text: "导出 HTML" });
    btnExportHtml.onclick = () => void this.exportHtmlFile();

    const btnPdf = right.createEl("button", { cls: "ro-btn", text: "导出 PDF" });
    btnPdf.onclick = () => void this.exportPdfFile();

    const btnSource = right.createEl("button", { cls: "ro-btn ro-btn-subtle", text: "源码" });
    btnSource.onclick = () => void this.plugin.switchLeafToMarkdown(this.leaf);
  }

  private buildFindBar(): void {
    this.findBarEl = this.rootEl.createDiv({ cls: "ro-find-bar" });
    this.findInputEl = this.findBarEl.createEl("input", {
      cls: "ro-find-input",
      type: "text",
      placeholder: "搜索 Readout 全文…",
    });
    this.findCountEl = this.findBarEl.createSpan({ cls: "ro-find-count", text: "" });
    const btnPrev = this.findBarEl.createEl("button", { cls: "ro-btn ro-btn-icon", text: "↑", attr: { title: "上一个" } });
    const btnNext = this.findBarEl.createEl("button", { cls: "ro-btn ro-btn-icon", text: "↓", attr: { title: "下一个" } });
    const btnClose = this.findBarEl.createEl("button", { cls: "ro-btn ro-btn-icon", text: "×", attr: { title: "关闭 (Esc)" } });

    this.findInputEl.addEventListener("input", () => this.runFind(this.findInputEl.value));
    this.findInputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.stepFind(e.shiftKey ? -1 : 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.closeFindBar();
      }
    });
    btnPrev.onclick = () => this.stepFind(-1);
    btnNext.onclick = () => this.stepFind(1);
    btnClose.onclick = () => this.closeFindBar();
  }

  private openFindBar(): void {
    this.findOpen = true;
    this.findBarEl.classList.add("is-open");
    this.findInputEl.focus();
    this.findInputEl.select();
    if (this.findInputEl.value) this.runFind(this.findInputEl.value);
  }

  private closeFindBar(): void {
    this.findOpen = false;
    this.findBarEl.classList.remove("is-open");
    this.clearFindHighlights();
    this.findCountEl.textContent = "";
  }

  private clearFindHighlights(): void {
    for (const mark of this.findHits) {
      const parent = mark.parentNode;
      if (!parent) continue;
      parent.replaceChild(document.createTextNode(mark.textContent || ""), mark);
      parent.normalize();
    }
    this.findHits = [];
    this.findIdx = -1;
  }

  private runFind(query: string): void {
    this.clearFindHighlights();
    const q = query.trim();
    if (!q) {
      this.findCountEl.textContent = "";
      return;
    }
    const qLower = q.toLowerCase();
    const pages = Array.from(this.stageEl.querySelectorAll("section.ro-page"));
    for (const page of pages) {
      const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => {
          const p = node.parentElement;
          if (!p) return NodeFilter.FILTER_REJECT;
          if (p.closest("svg, style, script, .ro-plot")) return NodeFilter.FILTER_REJECT;
          return node.nodeValue && node.nodeValue.toLowerCase().includes(qLower)
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_SKIP;
        },
      });
      const textNodes: Text[] = [];
      let cur: Node | null;
      while ((cur = walker.nextNode())) textNodes.push(cur as Text);
      for (const tn of textNodes) {
        const text = tn.nodeValue || "";
        const lower = text.toLowerCase();
        const frag = document.createDocumentFragment();
        let pos = 0;
        let idx = lower.indexOf(qLower, pos);
        while (idx >= 0) {
          if (idx > pos) frag.appendChild(document.createTextNode(text.slice(pos, idx)));
          const mark = document.createElement("mark");
          mark.className = "ro-find-hit";
          mark.textContent = text.slice(idx, idx + q.length);
          frag.appendChild(mark);
          this.findHits.push(mark);
          pos = idx + q.length;
          idx = lower.indexOf(qLower, pos);
        }
        if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
        tn.parentNode?.replaceChild(frag, tn);
      }
    }

    if (this.findHits.length === 0) {
      this.findCountEl.textContent = "0 处匹配";
      return;
    }
    this.findIdx = 0;
    this.focusFindHit(0);
  }

  private stepFind(delta: number): void {
    if (!this.findHits.length) return;
    this.findIdx = (this.findIdx + delta + this.findHits.length) % this.findHits.length;
    this.focusFindHit(this.findIdx);
  }

  private focusFindHit(idx: number): void {
    this.findHits.forEach((el, i) => el.classList.toggle("is-current", i === idx));
    const hit = this.findHits[idx];
    this.findCountEl.textContent = `${idx + 1} / ${this.findHits.length}`;
    if (!hit) return;
    const shell = hit.closest(".ro-page-shell") as HTMLElement | null;
    if (shell) {
      const pageIdx = Number(shell.getAttribute("data-index") || 0);
      if (this.presentMode) {
        this.goToPage(pageIdx);
      } else {
        this.setActivePageIndicator(pageIdx);
        hit.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  private setOutlineOpen(open: boolean, updateScale = true): void {
    this.outlineOpen = open;
    this.outlineEl.classList.toggle("is-open", open);
    this.btnOutline.classList.toggle("is-active", open);
    if (updateScale) this.updateScale();
  }

  private setPresentMode(on: boolean): void {
    if (on && !this.presentMode) {
      this.syncCurrentPageFromScroll();
    }
    this.presentMode = on;
    this.stageEl.classList.toggle("is-present", on);
    this.btnScroll.classList.toggle("is-active", !on);
    this.btnPresent.classList.toggle("is-active", on);
    this.pagerEl.classList.toggle("is-visible", on);
    if (on) {
      this.goToPage(this.currentPage);
    } else {
      const shells = Array.from(this.stageEl.querySelectorAll(".ro-page-shell")) as HTMLElement[];
      this.updateScale();
      shells[this.currentPage]?.scrollIntoView({ behavior: "auto", block: "start" });
      return;
    }
    this.updateScale();
  }

  /** Public outline metadata for external plugins (e.g. Quiet Outline). */
  getOutline(): OutlineEntry[] {
    return this.outlineEntries;
  }

  onPageChange(cb: (idx: number) => void): () => void {
    this.pageChangeListeners.add(cb);
    return () => this.pageChangeListeners.delete(cb);
  }

  onOutlineChange(cb: () => void): () => void {
    this.outlineChangeListeners.add(cb);
    return () => this.outlineChangeListeners.delete(cb);
  }

  /** Handle Obsidian link/heading navigation (`[[Note#Heading]]`, Search, Outline, Quick Switcher). */
  setEphemeralState(state: any): void {
    super.setEphemeralState(state);
    if (!state) return;
    if (!this.outlineEntries.length) {
      this.pendingEphemeralState = state;
      return;
    }
    this.pendingEphemeralState = null;
    if (typeof state.page === "number") {
      this.goToPage(state.page);
      return;
    }
    if (typeof state.line === "number") {
      const targetLine = state.line + 1; // Obsidian lines are 0-based; parser startLine is 1-based
      let best = 0;
      for (const entry of this.outlineEntries) {
        if (entry.startLine <= targetLine) best = entry.index;
        else break;
      }
      this.goToPage(best);
      return;
    }
    if (typeof state.subpath === "string") {
      const needle = state.subpath.replace(/^#+/, "").trim().toLowerCase();
      if (needle) {
        const hit = this.outlineEntries.find((e) => e.title.trim().toLowerCase() === needle);
        if (hit) this.goToPage(hit.index);
      }
    }
  }

  private setActivePageIndicator(idx: number): void {
    const prev = this.currentPage;
    this.currentPage = Math.max(0, Math.min(Math.max(0, this.totalPages - 1), idx));
    this.pagerTextEl.textContent = `${this.currentPage + 1} / ${Math.max(1, this.totalPages)}`;
    const items = Array.from(this.outlineListEl.querySelectorAll(".ro-outline-item"));
    items.forEach((el, i) => {
      const active = i === this.currentPage;
      el.classList.toggle("is-active", active);
      if (active) (el as HTMLElement).scrollIntoView({ block: "nearest" });
    });
    if (this.currentPage !== prev) {
      for (const cb of this.pageChangeListeners) {
        try {
          cb(this.currentPage);
        } catch {
          // ignore listener errors
        }
      }
    }
  }

  goToPage(idx: number): void {
    const shells = Array.from(this.stageEl.querySelectorAll(".ro-page-shell")) as HTMLElement[];
    if (!shells.length) return;
    const clamped = Math.max(0, Math.min(shells.length - 1, idx));
    shells.forEach((el, i) => el.classList.toggle("is-current", i === clamped));
    this.setActivePageIndicator(clamped);
    if (!this.presentMode) {
      shells[clamped]?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  private syncCurrentPageFromScroll(): void {
    const shells = Array.from(this.stageEl.querySelectorAll(".ro-page-shell")) as HTMLElement[];
    if (!shells.length) return;
    const stageRect = this.stageEl.getBoundingClientRect();
    const anchorY = stageRect.top + Math.min(180, stageRect.height * 0.25);
    let bestIdx = 0;
    let bestDist = Infinity;
    shells.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const dist = Math.abs(r.top - anchorY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    });
    if (bestIdx !== this.currentPage) {
      this.setActivePageIndicator(bestIdx);
    }
  }

  private renderOutline(entries: OutlineEntry[]): void {
    this.outlineHdEl.textContent = `结论目录 (${entries.length})`;
    this.outlineListEl.empty();
    for (const item of entries) {
      const cls = [
        "ro-outline-item",
        item.isCover ? "is-cover" : "",
        item.isSection ? "is-section" : "",
        item.index === this.currentPage ? "is-active" : "",
      ]
        .filter(Boolean)
        .join(" ");
      const btn = this.outlineListEl.createEl("button", { cls, attr: { title: item.title, "data-index": String(item.index) } });
      btn.createSpan({ cls: "ro-outline-num", text: item.isSection && item.sectionNumber ? item.sectionNumber : item.label });
      btn.createSpan({ cls: "ro-outline-title", text: item.title });
      btn.onclick = () => this.goToPage(item.index);
    }
  }

  private updateScale(): void {
    if (!this.stageEl || !this.rootEl) return;
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (w <= 0) return;
    const scale = this.presentMode
      ? Math.min((w - 28) / 1280, Math.max(0.3, (h - 24) / 720))
      : Math.min(1.0, Math.max(0.35, (w - 48) / 1280));
    this.rootEl.style.setProperty("--ro-scale", scale.toFixed(4));
  }

  private purgeCharts(): void {
    if (!this.stageEl) return;
    const plots = Array.from(this.stageEl.querySelectorAll(".ro-plot")) as HTMLElement[];
    for (const el of plots) {
      try {
        const ec = this.loadedECharts?.getInstanceByDom(el);
        if (ec) ec.dispose();
        else this.loadedPlotly?.purge(el);
      } catch {
        // ignore purge errors on detached nodes
      }
    }
  }

  async renderReadout(): Promise<void> {
    if (!this.stageEl || !this.rawText) return;
    const seq = ++this.renderSeq;
    const prevScrollTop = this.hasRenderedOnce ? this.stageEl.scrollTop : 0;

    const ast = parseReadout(this.rawText);
    const compiled = compileReadout(ast, this.themeOverride || undefined);
    this.totalPages = compiled.pagesHtml.length;
    this.currentPage = Math.max(0, Math.min(Math.max(0, this.totalPages - 1), this.currentPage));

    // Apply theme CSS variables safely (split on first `:`)
    for (const pair of compiled.cssVarsStyle.split(";")) {
      const idx = pair.indexOf(":");
      if (idx > 0) this.rootEl.style.setProperty(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }

    this.purgeCharts();
    this.findHits = [];
    this.findIdx = -1;

    this.stageEl.innerHTML = compiled.pagesHtml
      .map(
        (html, i) =>
          `<div class="ro-page-shell${i === this.currentPage ? " is-current" : ""}" data-index="${i}">${html}</div>`
      )
      .join("\n");

    this.outlineEntries = compiled.outline;
    this.renderOutline(compiled.outline);
    this.setActivePageIndicator(this.currentPage);
    if (this.pendingEphemeralState) {
      const st = this.pendingEphemeralState;
      this.pendingEphemeralState = null;
      this.setEphemeralState(st);
    }
    for (const cb of this.outlineChangeListeners) {
      try {
        cb();
      } catch {
        // ignore listener errors
      }
    }
    this.updateScale();

    // Resolve local vault images (`block:image`)
    compiled.diagnostics.push(...(await this.resolveVaultImages()));
    if (seq !== this.renderSeq) return;

    // Render all Plotly charts in-process with the bundled Plotly (no network, no iframes)
    if (compiled.charts.length > 0) {
      let Plotly: any = null;
      try {
        if (compiled.charts.some(c => !c.spec.option)) Plotly = await ensurePlotly(this.plugin);
        if (compiled.charts.some(c => c.spec.option)) this.loadedECharts = await ensureECharts(this.plugin);
        this.loadedPlotly = Plotly;
      } catch (err: any) {
        compiled.diagnostics.push({
          severity: "ERROR",
          code: "CHART_ENGINE_UNAVAILABLE",
          location: "Plugin",
          message: String(err?.message || err),
          fix: "Reinstall the readout release so the chart engine bundles sit next to main.js.",
        });
      }
      if (seq !== this.renderSeq) return;
      if (Plotly || this.loadedECharts) {
        for (const ch of compiled.charts) {
          if (seq !== this.renderSeq) return;
          const plotEl = this.stageEl.querySelector(`#${ch.domId}`) as HTMLElement | null;
          if (plotEl) {
            try {
              await drawChart(plotEl, ch.spec, Plotly, this.loadedECharts);
            } catch (err: any) {
              compiled.diagnostics.push({
                severity: "ERROR",
                code: "CHART_RENDER_ERR",
                location: `${ch.pageLabel} S${ch.slotIndex}`,
                message: String(err?.message || err),
                fix: "Check chart numeric arrays and YAML schema.",
              });
            }
          }
        }
      }
    }

    if (seq !== this.renderSeq) return;
    // Apply auto-fit / auto-continuation in place before measuring overflow
    fitPages(this.stageEl);
    this.totalPages = this.stageEl.querySelectorAll(".ro-page-shell").length;
    this.setActivePageIndicator(this.currentPage);
    if (this.hasRenderedOnce && !this.presentMode) {
      this.stageEl.scrollTop = prevScrollTop;
    }
    this.hasRenderedOnce = true;

    // Same overflow rule as the CLI Doctor (shared fitPages + measurePages + overflowDiagnostics)
    compiled.diagnostics.push(...overflowDiagnostics(measurePages(this.stageEl)));
    this.updateDiagnosticsUI(compiled.diagnostics);
    if (this.findOpen && this.findInputEl.value) {
      this.runFind(this.findInputEl.value);
    }
  }

  private updateDiagnosticsUI(diags: Diagnostic[]): void {
    const errs = diags.filter((d) => d.severity === "ERROR");
    const warns = diags.filter((d) => d.severity === "WARN");

    this.badgeEl.className = "ro-status-badge";
    if (errs.length > 0) {
      this.badgeEl.classList.add("is-err");
      this.badgeEl.textContent = `✕ ${errs.length} 错误` + (warns.length ? ` · ${warns.length} 提示` : "");
      this.badgeEl.setAttribute("title", "点击查看错误详情");
    } else if (warns.length > 0) {
      this.badgeEl.classList.add("is-warn");
      this.badgeEl.textContent = `⚠ ${warns.length} 提示`;
      this.badgeEl.setAttribute("title", "点击查看提示详情");
    } else {
      this.badgeEl.classList.add("is-ok");
      this.badgeEl.textContent = "✓";
      this.badgeEl.setAttribute("title", "校验通过，无排版错误");
      this.drawerOpen = false;
      this.drawerEl.classList.remove("is-open");
    }

    if (diags.length === 0) {
      this.drawerEl.empty();
      return;
    }

    this.drawerEl.innerHTML = diags
      .map(
        (d) =>
          `<div style="margin-bottom:4px;"><b>[${escapeHtml(d.severity)}] ${escapeHtml(d.location)} (${escapeHtml(d.code)})</b>: ${escapeHtml(d.message)} <span style="opacity:0.8;">→ ${escapeHtml(d.fix)}</span></div>`
      )
      .join("");
  }

  private findVaultImage(rawSrc: string): TFile | null {
    const clean = rawSrc.trim().replace(/^\[\[|\]\]$/g, "").split("|")[0].trim();
    if (!clean) return null;
    const direct = this.app.vault.getAbstractFileByPath(normalizePath(clean));
    if (direct instanceof TFile) return direct;
    return this.app.metadataCache.getFirstLinkpathDest(clean, this.file?.path || "");
  }

  private async resolveVaultImages(): Promise<Diagnostic[]> {
    const diags: Diagnostic[] = [];
    const imgs = Array.from(this.stageEl.querySelectorAll("img[data-ro-src]")) as HTMLImageElement[];
    for (const img of imgs) {
      const rawSrc = img.getAttribute("data-ro-src") || "";
      if (!rawSrc || /^(?:https?:\/\/|data:)/i.test(rawSrc)) continue;
      const tfile = this.findVaultImage(rawSrc);
      const pageLabel = img.closest("section.ro-page")?.getAttribute("data-page") || "Page";
      if (!tfile) {
        img.classList.add("is-missing");
        diags.push({
          severity: "ERROR",
          code: "MISSING_IMAGE",
          location: pageLabel,
          message: `Image "${rawSrc}" was not found in the vault.`,
          fix: "Check the vault-relative path or attachment filename in `block:image`.",
        });
        continue;
      }
      img.src = this.app.vault.getResourcePath(tfile);
    }
    return diags;
  }

  private async inlineVaultImages(compiled: CompiledReadout): Promise<CompiledReadout> {
    const mimeFor = (ext: string) => {
      const e = ext.toLowerCase();
      if (e === "png") return "image/png";
      if (e === "jpg" || e === "jpeg") return "image/jpeg";
      if (e === "webp") return "image/webp";
      if (e === "gif") return "image/gif";
      if (e === "svg") return "image/svg+xml";
      return "application/octet-stream";
    };
    const cache = new Map<string, string>();
    const pagesHtml: string[] = [];
    for (const html of compiled.pagesHtml) {
      const matches = Array.from(html.matchAll(/<img\b[^>]*data-ro-src="([^"]+)"[^>]*>/g));
      let out = html;
      for (const m of matches) {
        const rawSrc = m[1];
        if (/^(?:https?:\/\/|data:)/i.test(rawSrc)) continue;
        let dataUrl = cache.get(rawSrc);
        if (dataUrl === undefined) {
          const tfile = this.findVaultImage(rawSrc);
          if (tfile) {
            const buf = await this.app.vault.readBinary(tfile);
            const bytes = new Uint8Array(buf);
            let bin = "";
            for (let i = 0; i < bytes.length; i += 8192) {
              bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
            }
            dataUrl = `data:${mimeFor(tfile.extension)};base64,${btoa(bin)}`;
          } else {
            dataUrl = "";
          }
          cache.set(rawSrc, dataUrl);
        }
        if (dataUrl) {
          const replaced = m[0].includes(" src=")
            ? m[0].replace(/ src="[^"]*"/, ` src="${dataUrl}"`)
            : m[0].replace("<img ", `<img src="${dataUrl}" `);
          out = out.replace(m[0], replaced);
        }
      }
      pagesHtml.push(out);
    }
    return { ...compiled, pagesHtml };
  }

  private async runOffscreenRender<T>(html: string, action: (win: any) => Promise<T>): Promise<T> {
    const remote = getElectronRemote();
    if (!remote?.BrowserWindow) {
      throw new Error("Electron remote BrowserWindow is not available.");
    }
    const tmpHtml = join(tmpdir(), `readout-render-${Date.now()}-${Math.random().toString(36).slice(2)}.html`);
    writeFileSync(tmpHtml, html, "utf8");
    const win = new remote.BrowserWindow({
      show: false,
      width: 1280,
      height: 720,
      useContentSize: true,
      webPreferences: { offscreen: true },
    });
    try {
      await win.loadURL("file://" + encodeURI(tmpHtml));
      for (let t = 0; t < 150; t++) {
        if (await win.webContents.executeJavaScript("window.__ready === true")) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      await new Promise((r) => setTimeout(r, 180));
      return await action(win);
    } finally {
      win.destroy();
      try {
        unlinkSync(tmpHtml);
      } catch {
        // ignore
      }
    }
  }

  private async copyPagePng(pageIndex: number): Promise<void> {
    if (!this.file || this.totalPages === 0) return;
    const idx = Math.max(0, Math.min(this.totalPages - 1, pageIndex));
    const notice = new Notice(`正在渲染 P${idx + 1} 为 PNG…`, 0);
    try {
      const ast = parseReadout(this.rawText);
      const compiled = await this.inlineVaultImages(compileReadout(ast, this.themeOverride || undefined));
      const css = await this.plugin.readPluginCss();
      const html = buildStandaloneHtml(
        this.file.basename,
        compiled,
        css,
        { inline: await readPlotlySource(this.plugin), echarts: await readEChartsSource(this.plugin) },
        { capturePageIndex: idx }
      );
      const img = await this.runOffscreenRender(html, async (win) => await win.webContents.capturePage());
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { clipboard } = require("electron");
      clipboard.writeImage(img);
      notice.hide();
      new Notice(`已复制 P${idx + 1} 为高清 PNG 到剪贴板`);
    } catch (err: any) {
      notice.hide();
      new Notice(`复制 PNG 失败：${err?.message || err}`);
    }
  }

  private async exportHtmlFile(): Promise<void> {
    if (!this.file) return;
    const ast = parseReadout(this.rawText);
    const compiled = await this.inlineVaultImages(compileReadout(ast, this.themeOverride || undefined));
    const css = await this.plugin.readPluginCss();
    const plotly = this.plugin.settings.embedPlotlyInExport
      ? { inline: await readPlotlySource(this.plugin), echarts: await readEChartsSource(this.plugin) }
      : ({ cdn: true } as const);
    const html = buildStandaloneHtml(this.file.basename, compiled, css, plotly);

    const folder = this.plugin.settings.exportFolder;
    if (folder && !(await this.app.vault.adapter.exists(folder))) {
      await this.app.vault.createFolder(folder);
    }
    const outRel = normalizePath(folder ? `${folder}/${this.file.basename}.html` : `${this.file.basename}.html`);
    await this.app.vault.adapter.write(outRel, html);
    new Notice(`已导出交互式单文件 HTML：${outRel}`);
  }

  private async exportPdfFile(): Promise<void> {
    if (!this.file) return;
    const ast = parseReadout(this.rawText);
    const compiled = await this.inlineVaultImages(compileReadout(ast, this.themeOverride || undefined));
    const css = await this.plugin.readPluginCss();
    // Offline render: always inline Plotly and vault images.
    const html = buildStandaloneHtml(this.file.basename, compiled, css, { inline: await readPlotlySource(this.plugin), echarts: await readEChartsSource(this.plugin) });

    if (getElectronRemote()?.BrowserWindow) {
      const notice = new Notice("正在生成矢量 PDF…", 0);
      try {
        const pdfData: Buffer | Uint8Array = await this.runOffscreenRender(html, async (win) => {
          return await win.webContents.printToPDF({
            printBackground: true,
            preferCSSPageSize: true,
            margins: { top: 0, bottom: 0, left: 0, right: 0 },
          });
        });
        const folder = this.plugin.settings.exportFolder;
        if (folder && !(await this.app.vault.adapter.exists(folder))) {
          await this.app.vault.createFolder(folder);
        }
        const outRel = normalizePath(folder ? `${folder}/${this.file.basename}.pdf` : `${this.file.basename}.pdf`);
        const arrBuf = pdfData.buffer.slice(pdfData.byteOffset, pdfData.byteOffset + pdfData.byteLength);
        await this.app.vault.adapter.writeBinary(outRel, arrBuf);
        notice.hide();
        new Notice(`已静默导出 PDF：${outRel}`);
        return;
      } catch (err: any) {
        notice.hide();
        console.warn("[readout] Offscreen printToPDF failed, falling back to print dialog:", err);
      }
    }

    // Fallback when Electron remote is unavailable
    const win = window.open("", "_blank", "width=1280,height=760");
    if (!win) {
      new Notice("无法打开打印窗口，请先导出 HTML 后在浏览器打印 PDF。");
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    setTimeout(() => {
      win.focus();
      win.print();
    }, 1200);
  }
}
