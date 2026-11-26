import { MarkdownView, Notice, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { compileReadout } from "./core/compiler";
import { ensureBuiltinsRegistered, parseReadout, validateReadout } from "./core/parser";
import { BUILD_ID, PLOTLY_VERSION } from "./core/build-info";
import { fitPages, measurePages } from "./core/limits";
import { renderComponentReference } from "./core/reference";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./core/registries";
import { generateShowcaseReadout } from "./core/showcase";
import { registerCustomTheme } from "./core/themes";
import { ensureECharts, echartsPath } from "./obsidian/echarts";
import { ensurePlotly, plotlyPath } from "./obsidian/plotly";
import { DEFAULT_SETTINGS, type ReadoutSettings, ReadoutSettingTab, normalizeExportFolder } from "./obsidian/settings";
import { ReadoutView, VIEW_TYPE_READOUT } from "./obsidian/view";

export default class ReadoutPlugin extends Plugin {
  settings: ReadoutSettings = { ...DEFAULT_SETTINGS };
  /** Tracks leaves where the user explicitly switched to Markdown so we don't force-reopen ReadoutView */
  private markdownOverrideLeaves = new WeakMap<WorkspaceLeaf, string>();
  private decoratedMarkdownViews = new WeakSet<MarkdownView>();

  /** Public API, also used by the CLI Doctor's live probe via `app.plugins.plugins["readout"].api`. */
  public api = {
    buildId: BUILD_ID,
    plotlyVersion: PLOTLY_VERSION,
    ThemeRegistry,
    LayoutRegistry,
    BlockRegistry,
    ChartRegistry,
    parseReadout,
    compileReadout,
    validateReadout,
    fitPages,
    measurePages,
    renderComponentReference,
    generateShowcaseReadout,
    ensureECharts: () => ensureECharts(this),
    echartsPath: () => echartsPath(this),
    ensurePlotly: () => ensurePlotly(this),
    plotlyPath: () => plotlyPath(this),
    customThemesFolder: () => this.settings.customThemesFolder,
  };

  async onload(): Promise<void> {
    ensureBuiltinsRegistered();
    await this.loadSettings();
    this.addSettingTab(new ReadoutSettingTab(this));
    await this.loadCustomVaultThemes();

    this.registerView(VIEW_TYPE_READOUT, (leaf) => new ReadoutView(leaf, this));
    this.registerHoverLinkSource(VIEW_TYPE_READOUT, {
      display: "Readout",
      defaultMod: false,
    });

    this.addCommand({
      id: "toggle-readout-view",
      name: "Toggle Readout View / Markdown",
      callback: () => {
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf) return;
        if (leaf.view.getViewType() === VIEW_TYPE_READOUT) {
          void this.switchLeafToMarkdown(leaf);
        } else if (leaf.view instanceof MarkdownView && leaf.view.file) {
          void this.switchLeafToReadout(leaf, leaf.view.file);
        }
      },
    });

    this.addCommand({
      id: "generate-style-showcase",
      name: "生成全样式预览样例 (Generate Style Showcase)",
      callback: () => {
        void this.generateAndOpenShowcase();
      },
    });

    // Auto-open `readout: true` notes in ReadoutView when opened in a leaf
    this.registerEvent(
      this.app.workspace.on("file-open", (file) => {
        if (!file || file.extension !== "md") return;
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf) return;
        this.maybeAutoSwitchLeaf(leaf, file);
      })
    );

    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        for (const leaf of this.app.workspace.getLeavesOfType("markdown")) {
          const mv = leaf.view as MarkdownView;
          if (mv?.file) {
            this.ensureMarkdownToggleAction(mv);
            this.maybeAutoSwitchLeaf(leaf, mv.file);
          }
        }
      })
    );

    // Expose global reference for CLI Doctor inspection
    (window as any).Readout = this.api;
  }

  onunload(): void {
    delete (window as any).Readout;
  }

  private isReadoutFile(file: TFile): boolean {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    return Boolean(fm && fm.readout === true);
  }

  private maybeAutoSwitchLeaf(leaf: WorkspaceLeaf, file: TFile): void {
    if (leaf.view.getViewType() === VIEW_TYPE_READOUT) return;
    if (!this.isReadoutFile(file)) return;
    if (this.markdownOverrideLeaves.get(leaf) === file.path) return;
    void this.switchLeafToReadout(leaf, file);
  }

  private ensureMarkdownToggleAction(mv: MarkdownView): void {
    if (this.decoratedMarkdownViews.has(mv)) return;
    this.decoratedMarkdownViews.add(mv);
    mv.addAction("book-open", "切换为 Readout 视图", () => {
      if (mv.file) {
        this.markdownOverrideLeaves.delete(mv.leaf);
        void this.switchLeafToReadout(mv.leaf, mv.file);
      }
    });
  }

  async switchLeafToReadout(leaf: WorkspaceLeaf, file: TFile): Promise<void> {
    this.markdownOverrideLeaves.delete(leaf);
    await leaf.setViewState({
      type: VIEW_TYPE_READOUT,
      state: { file: file.path },
      active: true,
    });
  }

  async switchLeafToMarkdown(leaf: WorkspaceLeaf): Promise<void> {
    const view = leaf.view as ReadoutView;
    const filePath = view?.file?.path;
    if (!filePath) return;
    this.markdownOverrideLeaves.set(leaf, filePath);
    await leaf.setViewState({
      type: "markdown",
      state: { file: filePath },
      active: true,
    });
  }

  async readPluginCss(): Promise<string> {
    const cssPath = `${this.manifest.dir}/styles.css`;
    if (await this.app.vault.adapter.exists(cssPath)) {
      return await this.app.vault.adapter.read(cssPath);
    }
    return "";
  }

  async loadSettings(): Promise<void> {
    const stored = (await this.loadData()) || {};
    this.settings = { ...DEFAULT_SETTINGS, ...stored };
    this.settings.exportFolder = normalizeExportFolder(this.settings.exportFolder);
    this.settings.customThemesFolder =
      normalizeExportFolder(this.settings.customThemesFolder) || DEFAULT_SETTINGS.customThemesFolder;
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async loadCustomVaultThemes(): Promise<void> {
    const dir = this.settings.customThemesFolder;
    if (!dir || !(await this.app.vault.adapter.exists(dir))) return;
    const listed = await this.app.vault.adapter.list(dir);
    for (const f of listed.files) {
      if (!f.endsWith(".json")) continue;
      try {
        registerCustomTheme(JSON.parse(await this.app.vault.adapter.read(f)));
      } catch (e) {
        console.warn(`[readout] Skipped custom theme ${f}:`, e);
      }
    }
  }

  async generateAndOpenShowcase(): Promise<void> {
    const hasTemp = await this.app.vault.adapter.exists("00 Temp");
    const targetPath = hasTemp ? "00 Temp/Readout 全样式预览样例.md" : "Readout 全样式预览样例.md";
    const md = generateShowcaseReadout({ theme: "light" });
    const existing = this.app.vault.getAbstractFileByPath(targetPath);
    let file: TFile;
    if (existing instanceof TFile) {
      await this.app.vault.modify(existing, md);
      file = existing;
    } else {
      file = await this.app.vault.create(targetPath, md);
    }
    const leaf = this.app.workspace.getLeaf(false);
    await this.switchLeafToReadout(leaf, file);
    new Notice(`已生成全样式预览样例：${targetPath}`);
  }
}
