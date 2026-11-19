import { Notice, TextFileView, WorkspaceLeaf } from "obsidian";
import { compileDeck } from "../core/compiler";
import { parseDeck } from "../core/parser";
import { ThemeRegistry } from "../core/registries";
import type { Diagnostic } from "../core/types";
import type IBDeckPlugin from "../main";
import { buildStandaloneHtml } from "./exporter";

export const VIEW_TYPE_IB_DECK = "ib-deck";
const PLOTLY_CDN = "https://cdn.plot.ly/plotly-2.35.2.min.js";

let plotlyPromise: Promise<any> | null = null;

export async function ensurePlotly(app: any): Promise<any> {
  const win = window as any;
  if (win.__ibDeckPlotly) return win.__ibDeckPlotly;
  if (win.Plotly && win.Plotly.newPlot) {
    win.__ibDeckPlotly = win.Plotly;
    return win.Plotly;
  }
  if (!plotlyPromise) {
    plotlyPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = PLOTLY_CDN;
      script.async = true;
      script.onload = () => {
        if (win.Plotly) {
          win.__ibDeckPlotly = win.Plotly;
          resolve(win.Plotly);
        } else {
          resolve(app?.plugins?.plugins?.["obsidian-plotly"]?.Plotly || null);
        }
      };
      script.onerror = () => {
        resolve(app?.plugins?.plugins?.["obsidian-plotly"]?.Plotly || null);
      };
      document.head.appendChild(script);
    });
  }
  return plotlyPromise;
}

export class IBDeckView extends TextFileView {
  plugin: IBDeckPlugin;
  rawText = "";
  presentMode = false;
  currentSlide = 0;
  themeOverride = "";
  drawerOpen = false;

  rootEl!: HTMLElement;
  stageEl!: HTMLElement;
  drawerEl!: HTMLElement;
  badgeEl!: HTMLElement;
  resizeObserver: ResizeObserver | null = null;
  keyHandler: ((e: KeyboardEvent) => void) | null = null;

  constructor(leaf: WorkspaceLeaf, plugin: IBDeckPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_IB_DECK;
  }

  getDisplayText(): string {
    return this.file ? `${this.file.basename}` : "IB Deck";
  }

  getIcon(): string {
    return "presentation";
  }

  getViewData(): string {
    return this.rawText;
  }

  setViewData(data: string, _clear: boolean): void {
    this.rawText = data;
    void this.renderDeck();
  }

  clear(): void {
    this.rawText = "";
    if (this.stageEl) this.stageEl.empty();
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.style.padding = "0";
    this.contentEl.style.overflow = "hidden";

    this.rootEl = this.contentEl.createDiv({ cls: "ibd-view-root" });
    this.buildToolbar();
    this.drawerEl = this.rootEl.createDiv({ cls: "ibd-diag-drawer" });
    this.stageEl = this.rootEl.createDiv({ cls: "ibd-stage" });

    // Delegate wikilink clicks inside slides
    this.stageEl.addEventListener("click", (evt) => {
      const target = (evt.target as HTMLElement)?.closest(".ibd-wikilink") as HTMLElement | null;
      if (target) {
        evt.preventDefault();
        const href = target.getAttribute("data-href");
        if (href) {
          void this.app.workspace.openLinkText(href, this.file?.path || "", evt.metaKey || evt.ctrlKey);
        }
      }
    });

    this.resizeObserver = new ResizeObserver(() => this.updateScale());
    this.resizeObserver.observe(this.stageEl);

    this.keyHandler = (e: KeyboardEvent) => {
      if (!this.presentMode) return;
      if (this.app.workspace.activeLeaf !== this.leaf) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        this.goToSlide(this.currentSlide + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        this.goToSlide(this.currentSlide - 1);
      } else if (e.key === "Escape") {
        this.setPresentMode(false);
      }
    };
    window.addEventListener("keydown", this.keyHandler);
  }

  async onClose(): Promise<void> {
    this.resizeObserver?.disconnect();
    if (this.keyHandler) window.removeEventListener("keydown", this.keyHandler);
  }

  private buildToolbar(): void {
    const bar = this.rootEl.createDiv({ cls: "ibd-toolbar" });
    const left = bar.createDiv({ cls: "ibd-toolbar-group" });
    const right = bar.createDiv({ cls: "ibd-toolbar-group" });

    const btnScroll = left.createEl("button", { cls: "ibd-btn is-active", text: "画册连读" });
    const btnPresent = left.createEl("button", { cls: "ibd-btn", text: "单页演示" });

    btnScroll.onclick = () => {
      btnScroll.classList.add("is-active");
      btnPresent.classList.remove("is-active");
      this.setPresentMode(false);
    };
    btnPresent.onclick = () => {
      btnPresent.classList.add("is-active");
      btnScroll.classList.remove("is-active");
      this.setPresentMode(true);
    };

    // Theme selector
    const themeSelect = left.createEl("select", { cls: "ibd-select" });
    themeSelect.createEl("option", { value: "", text: "主题：跟随文档" });
    for (const t of ThemeRegistry.list()) {
      themeSelect.createEl("option", { value: t.id, text: `主题：${t.id}` });
    }
    themeSelect.onchange = () => {
      this.themeOverride = themeSelect.value;
      void this.renderDeck();
    };

    this.badgeEl = left.createSpan({ cls: "ibd-status-badge is-ok", text: "✓ 校验通过" });
    this.badgeEl.onclick = () => {
      this.drawerOpen = !this.drawerOpen;
      this.drawerEl.classList.toggle("is-open", this.drawerOpen);
    };

    const btnSource = right.createEl("button", { cls: "ibd-btn", text: "编辑源码" });
    btnSource.onclick = () => {
      void this.plugin.switchLeafToMarkdown(this.leaf);
    };

    const btnExportHtml = right.createEl("button", { cls: "ibd-btn", text: "导出 HTML" });
    btnExportHtml.onclick = () => {
      void this.exportHtmlFile();
    };

    const btnPrint = right.createEl("button", { cls: "ibd-btn", text: "导出 PDF" });
    btnPrint.onclick = () => {
      void this.printPdf();
    };
  }

  private setPresentMode(on: boolean): void {
    this.presentMode = on;
    this.stageEl.classList.toggle("is-present", on);
    if (on) this.goToSlide(this.currentSlide);
    this.updateScale();
  }

  private goToSlide(idx: number): void {
    const shells = Array.from(this.stageEl.querySelectorAll(".ibd-slide-shell"));
    if (!shells.length) return;
    this.currentSlide = Math.max(0, Math.min(shells.length - 1, idx));
    shells.forEach((el, i) => el.classList.toggle("is-current", i === this.currentSlide));
  }

  private updateScale(): void {
    if (!this.stageEl || !this.rootEl) return;
    const w = this.stageEl.clientWidth;
    const h = this.stageEl.clientHeight;
    if (w <= 0) return;
    const scale = this.presentMode
      ? Math.min((w - 28) / 1280, Math.max(0.3, (h - 24) / 720))
      : Math.min(1.0, Math.max(0.35, (w - 48) / 1280));
    this.rootEl.style.setProperty("--ibd-scale", scale.toFixed(4));
  }

  async renderDeck(): Promise<void> {
    if (!this.stageEl || !this.rawText) return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);

    // Apply theme CSS variables
    for (const pair of compiled.cssVarsStyle.split(";")) {
      const [k, v] = pair.split(":");
      if (k && v) this.rootEl.style.setProperty(k.trim(), v.trim());
    }

    this.stageEl.innerHTML = compiled.slidesHtml
      .map(
        (html, i) =>
          `<div class="ibd-slide-shell${i === this.currentSlide ? " is-current" : ""}">${html}</div>`
      )
      .join("\n");

    this.updateScale();

    // Render all Plotly charts directly in-process (no iframes!)
    if (compiled.charts.length > 0) {
      const Plotly = await ensurePlotly(this.app);
      if (Plotly) {
        for (const ch of compiled.charts) {
          const plotEl = this.stageEl.querySelector(`#${ch.domId}`) as HTMLElement | null;
          if (plotEl) {
            try {
              await Plotly.newPlot(plotEl, ch.spec.data, ch.spec.layout, ch.spec.config);
            } catch (err: any) {
              compiled.diagnostics.push({
                severity: "ERROR",
                code: "PLOTLY_RENDER_ERR",
                location: `${ch.slideLabel} S${ch.slotIndex}`,
                message: String(err?.message || err),
                fix: "Check chart numeric arrays and YAML schema.",
              });
            }
          }
        }
      }
    }

    // Real-time live DOM overflow probe on canonical 1280x720 slides!
    this.probeDomOverflow(compiled.diagnostics);
    this.updateDiagnosticsUI(compiled.diagnostics);
  }

  private probeDomOverflow(diags: Diagnostic[]): void {
    const slides = Array.from(this.stageEl.querySelectorAll("section.ibd-slide")) as HTMLElement[];
    for (const sec of slides) {
      if (sec.classList.contains("is-chromeless")) continue;
      const label = sec.getAttribute("data-slide") || "Slide";
      if (sec.scrollHeight > 724) {
        diags.push({
          severity: "WARN",
          code: "SLIDE_OVERFLOW_Y",
          location: label,
          message: `Slide content height is ${sec.scrollHeight}px (+${sec.scrollHeight - 720}px over 720px canvas).`,
          fix: "Shorten rows/text or pass a smaller `height:` on the chart block.",
        });
      }
    }
  }

  private updateDiagnosticsUI(diags: Diagnostic[]): void {
    const errs = diags.filter((d) => d.severity === "ERROR");
    const warns = diags.filter((d) => d.severity === "WARN");

    this.badgeEl.className = "ibd-status-badge";
    if (errs.length > 0) {
      this.badgeEl.classList.add("is-err");
      this.badgeEl.textContent = `✕ ${errs.length} 错误` + (warns.length ? ` · ${warns.length} 提示` : "");
    } else if (warns.length > 0) {
      this.badgeEl.classList.add("is-warn");
      this.badgeEl.textContent = `⚠ ${warns.length} 排版提示`;
    } else {
      this.badgeEl.classList.add("is-ok");
      this.badgeEl.textContent = "✓ 0 Issues";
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
          `<div style="margin-bottom:4px;"><b>[${d.severity}] ${d.location} (${d.code})</b>: ${d.message} <span style="opacity:0.8;">→ ${d.fix}</span></div>`
      )
      .join("");
  }

  private async exportHtmlFile(): Promise<void> {
    if (!this.file) return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);
    const css = await this.plugin.readPluginCss();
    const html = buildStandaloneHtml(this.file.basename, compiled, css);

    const exportFolder = "export";
    if (!(await this.app.vault.adapter.exists(exportFolder))) {
      await this.app.vault.adapter.mkdir(exportFolder);
    }
    const outRel = `${exportFolder}/${this.file.basename}.html`;
    await this.app.vault.adapter.write(outRel, html);
    new Notice(`已导出交互式单文件 HTML：${outRel}`);
  }

  private async printPdf(): Promise<void> {
    if (!this.file) return;
    const ast = parseDeck(this.rawText);
    const compiled = compileDeck(ast, this.themeOverride || undefined);
    const css = await this.plugin.readPluginCss();
    const html = buildStandaloneHtml(this.file.basename, compiled, css);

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
    }, 900);
  }
}
