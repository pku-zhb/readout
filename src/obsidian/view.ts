import { normalizePath, Notice, TFile, TextFileView, WorkspaceLeaf } from "obsidian";
import { compileReadout, type CompiledReadout } from "../core/compiler";
import { parseReadout } from "../core/parser";
import { ThemeRegistry } from "../core/registries";
import type { Diagnostic } from "../core/types";
import type ReadoutPlugin from "../main";
import { measurePages, overflowDiagnostics } from "../core/limits";
import { buildStandaloneHtml } from "./exporter";
import { ensurePlotly, readPlotlySource } from "./plotly";

export const VIEW_TYPE_READOUT = "readout";

export class ReadoutView extends TextFileView {
  plugin: ReadoutPlugin;
  rawText = "";
  presentMode = false;
  currentPage = 0;
  themeOverride = "";
  drawerOpen = false;

  rootEl!: HTMLElement;
  stageEl!: HTMLElement;
  drawerEl!: HTMLElement;
  badgeEl!: HTMLElement;
  resizeObserver: ResizeObserver | null = null;
  keyHandler: ((e: KeyboardEvent) => void) | null = null;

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

  setViewData(data: string, _clear: boolean): void {
    this.rawText = data;
    void this.renderReadout();
  }

  clear(): void {
    this.rawText = "";
    if (this.stageEl) this.stageEl.empty();
  }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.contentEl.style.padding = "0";
    this.contentEl.style.overflow = "hidden";

    this.rootEl = this.contentEl.createDiv({ cls: "ro-view-root" });
    this.buildToolbar();
    this.drawerEl = this.rootEl.createDiv({ cls: "ro-diag-drawer" });
    this.stageEl = this.rootEl.createDiv({ cls: "ro-stage" });

    // Delegate wikilink clicks inside pages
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

    this.resizeObserver = new ResizeObserver(() => this.updateScale());
    this.resizeObserver.observe(this.stageEl);

    this.keyHandler = (e: KeyboardEvent) => {
      if (!this.presentMode) return;
      if (this.app.workspace.activeLeaf !== this.leaf) return;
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
    window.addEventListener("keydown", this.keyHandler);
  }

  async onClose(): Promise<void> {
    this.resizeObserver?.disconnect();
    if (this.keyHandler) window.removeEventListener("keydown", this.keyHandler);
  }

  private buildToolbar(): void {
    const bar = this.rootEl.createDiv({ cls: "ro-toolbar" });
    const left = bar.createDiv({ cls: "ro-toolbar-group" });
    const right = bar.createDiv({ cls: "ro-toolbar-group" });

    const btnScroll = left.createEl("button", { cls: "ro-btn is-active", text: "连读视图" });
    const btnPresent = left.createEl("button", { cls: "ro-btn", text: "单页翻阅" });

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
    const themeSelect = left.createEl("select", { cls: "ro-select" });
    themeSelect.createEl("option", { value: "", text: "主题：跟随文档" });
    for (const t of ThemeRegistry.list()) {
      themeSelect.createEl("option", { value: t.id, text: `主题：${t.id}` });
    }
    themeSelect.onchange = () => {
      this.themeOverride = themeSelect.value;
      void this.renderReadout();
    };

    this.badgeEl = left.createSpan({ cls: "ro-status-badge is-ok", text: "✓ 校验通过" });
    this.badgeEl.onclick = () => {
      this.drawerOpen = !this.drawerOpen;
      this.drawerEl.classList.toggle("is-open", this.drawerOpen);
    };

    const btnSource = right.createEl("button", { cls: "ro-btn", text: "查看源码" });
    btnSource.onclick = () => {
      void this.plugin.switchLeafToMarkdown(this.leaf);
    };

    const btnExportHtml = right.createEl("button", { cls: "ro-btn", text: "导出 HTML" });
    btnExportHtml.onclick = () => {
      void this.exportHtmlFile();
    };

    const btnPrint = right.createEl("button", { cls: "ro-btn", text: "导出 PDF" });
    btnPrint.onclick = () => {
      void this.printPdf();
    };
  }

  private setPresentMode(on: boolean): void {
    this.presentMode = on;
    this.stageEl.classList.toggle("is-present", on);
    if (on) this.goToPage(this.currentPage);
    this.updateScale();
  }

  private goToPage(idx: number): void {
    const shells = Array.from(this.stageEl.querySelectorAll(".ro-page-shell"));
    if (!shells.length) return;
    this.currentPage = Math.max(0, Math.min(shells.length - 1, idx));
    shells.forEach((el, i) => el.classList.toggle("is-current", i === this.currentPage));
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

  async renderReadout(): Promise<void> {
    if (!this.stageEl || !this.rawText) return;
    const ast = parseReadout(this.rawText);
    const compiled = compileReadout(ast, this.themeOverride || undefined);

    // Apply theme CSS variables
    for (const pair of compiled.cssVarsStyle.split(";")) {
      const idx = pair.indexOf(":");
      if (idx > 0) this.rootEl.style.setProperty(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }

    this.stageEl.innerHTML = compiled.pagesHtml
      .map(
        (html, i) =>
          `<div class="ro-page-shell${i === this.currentPage ? " is-current" : ""}">${html}</div>`
      )
      .join("\n");

    this.updateScale();

    // Resolve local vault images (`block:image`)
    compiled.diagnostics.push(...(await this.resolveVaultImages()));

    // Render all Plotly charts in-process with the bundled Plotly (no network, no iframes)
    if (compiled.charts.length > 0) {
      let Plotly: any = null;
      try {
        Plotly = await ensurePlotly(this.plugin);
      } catch (err: any) {
        compiled.diagnostics.push({
          severity: "ERROR",
          code: "PLOTLY_UNAVAILABLE",
          location: "Plugin",
          message: String(err?.message || err),
          fix: "Reinstall the readout release so plotly.min.js sits next to main.js.",
        });
      }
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
                location: `${ch.pageLabel} S${ch.slotIndex}`,
                message: String(err?.message || err),
                fix: "Check chart numeric arrays and YAML schema.",
              });
            }
          }
        }
      }
    }

    // Same overflow rule as the CLI Doctor (shared measurePages + overflowDiagnostics)
    compiled.diagnostics.push(...overflowDiagnostics(measurePages(this.stageEl)));
    this.updateDiagnosticsUI(compiled.diagnostics);
  }

  private updateDiagnosticsUI(diags: Diagnostic[]): void {
    const errs = diags.filter((d) => d.severity === "ERROR");
    const warns = diags.filter((d) => d.severity === "WARN");

    this.badgeEl.className = "ro-status-badge";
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

  private async exportHtmlFile(): Promise<void> {
    if (!this.file) return;
    const ast = parseReadout(this.rawText);
    const compiled = await this.inlineVaultImages(compileReadout(ast, this.themeOverride || undefined));
    const css = await this.plugin.readPluginCss();
    const plotly = this.plugin.settings.embedPlotlyInExport
      ? { inline: await readPlotlySource(this.plugin) }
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

  private async printPdf(): Promise<void> {
    if (!this.file) return;
    const ast = parseReadout(this.rawText);
    const compiled = await this.inlineVaultImages(compileReadout(ast, this.themeOverride || undefined));
    const css = await this.plugin.readPluginCss();
    // The print window is transient, so it always inlines Plotly and works offline.
    const html = buildStandaloneHtml(this.file.basename, compiled, css, { inline: await readPlotlySource(this.plugin) });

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
