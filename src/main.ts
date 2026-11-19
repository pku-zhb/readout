import { MarkdownView, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { compileDeck } from "./core/compiler";
import { ensureBuiltinsRegistered, parseDeck, validateDeck } from "./core/parser";
import { BUILD_ID, PLOTLY_VERSION } from "./core/build-info";
import { measureSlides } from "./core/limits";
import { renderComponentReference } from "./core/reference";
import { BlockRegistry, ChartRegistry, LayoutRegistry, ThemeRegistry } from "./core/registries";
import { CUSTOM_THEMES_DIR, registerCustomTheme } from "./core/themes";
import { ensurePlotly, plotlyPath } from "./obsidian/plotly";
import { DEFAULT_SETTINGS, type IBDeckSettings, IBDeckSettingTab, normalizeExportFolder } from "./obsidian/settings";
import { IBDeckView, VIEW_TYPE_IB_DECK } from "./obsidian/view";

export default class IBDeckPlugin extends Plugin {
  settings: IBDeckSettings = { ...DEFAULT_SETTINGS };
  /** Tracks leaves where the user explicitly clicked "Edit Markdown" so we don't force-reopen IBDeckView */
  private markdownOverrideLeaves = new WeakMap<WorkspaceLeaf, string>();
  private decoratedMarkdownViews = new WeakSet<MarkdownView>();

  /** Public API, also used by the CLI Doctor's live probe via `app.plugins.plugins["ib-deck"].api`. */
  public api = {
    buildId: BUILD_ID,
    plotlyVersion: PLOTLY_VERSION,
    ThemeRegistry,
    LayoutRegistry,
    BlockRegistry,
    ChartRegistry,
    parseDeck,
    compileDeck,
    validateDeck,
    measureSlides,
    renderComponentReference,
    exportCatalogMarkdown: renderComponentReference,
    ensurePlotly: () => ensurePlotly(this),
    plotlyPath: () => plotlyPath(this),
  };

  async onload(): Promise<void> {
    ensureBuiltinsRegistered();
    await this.loadSettings();
    this.addSettingTab(new IBDeckSettingTab(this));
    await this.loadCustomVaultThemes();

    this.registerView(VIEW_TYPE_IB_DECK, (leaf) => new IBDeckView(leaf, this));

    this.addCommand({
      id: "toggle-ib-deck-view",
      name: "Toggle IB Deck Slide View / Markdown Editor",
      callback: () => {
        const leaf = this.app.workspace.activeLeaf;
        if (!leaf) return;
        if (leaf.view.getViewType() === VIEW_TYPE_IB_DECK) {
          void this.switchLeafToMarkdown(leaf);
        } else if (leaf.view instanceof MarkdownView && leaf.view.file) {
          void this.switchLeafToDeck(leaf, leaf.view.file);
        }
      },
    });

    // Auto-open `deck: true` notes in IBDeckView when opened in a leaf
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

    // Expose global reference for CLI doctor inspection
    (window as any).IBDeck = this.api;
  }

  onunload(): void {
    delete (window as any).IBDeck;
  }

  private isDeckFile(file: TFile): boolean {
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    return Boolean(fm && (fm.deck === true || fm.slides === "ib-deck"));
  }

  private maybeAutoSwitchLeaf(leaf: WorkspaceLeaf, file: TFile): void {
    if (leaf.view.getViewType() === VIEW_TYPE_IB_DECK) return;
    if (!this.isDeckFile(file)) return;
    if (this.markdownOverrideLeaves.get(leaf) === file.path) return;
    void this.switchLeafToDeck(leaf, file);
  }

  private ensureMarkdownToggleAction(mv: MarkdownView): void {
    if (this.decoratedMarkdownViews.has(mv)) return;
    this.decoratedMarkdownViews.add(mv);
    mv.addAction("presentation", "切换为 IB Deck 画册视图", () => {
      if (mv.file) {
        this.markdownOverrideLeaves.delete(mv.leaf);
        void this.switchLeafToDeck(mv.leaf, mv.file);
      }
    });
  }

  async switchLeafToDeck(leaf: WorkspaceLeaf, file: TFile): Promise<void> {
    this.markdownOverrideLeaves.delete(leaf);
    await leaf.setViewState({
      type: VIEW_TYPE_IB_DECK,
      state: { file: file.path },
      active: true,
    });
  }

  async switchLeafToMarkdown(leaf: WorkspaceLeaf): Promise<void> {
    const view = leaf.view as IBDeckView;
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
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  async loadCustomVaultThemes(): Promise<void> {
    if (!(await this.app.vault.adapter.exists(CUSTOM_THEMES_DIR))) return;
    const listed = await this.app.vault.adapter.list(CUSTOM_THEMES_DIR);
    for (const f of listed.files) {
      if (!f.endsWith(".json")) continue;
      try {
        registerCustomTheme(JSON.parse(await this.app.vault.adapter.read(f)));
      } catch (e) {
        console.warn(`[ib-deck] Skipped custom theme ${f}:`, e);
      }
    }
  }
}
