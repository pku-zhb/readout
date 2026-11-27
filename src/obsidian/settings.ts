import { normalizePath, PluginSettingTab, Setting } from "obsidian";
import { CUSTOM_THEMES_DIR } from "../core/themes";
import type ReadoutPlugin from "../main";

export interface ReadoutSettings {
  /** Vault-relative folder for HTML and PDF exports. Empty string means the vault root. */
  exportFolder: string;
  /** Inline the bundled Plotly into exported HTML (offline, ~4.6 MB) instead of the CDN tag. */
  embedPlotlyInExport: boolean;
  /** Vault-relative folder scanned for custom theme JSON files. */
  customThemesFolder: string;
}

export const DEFAULT_SETTINGS: ReadoutSettings = {
  exportFolder: "export",
  embedPlotlyInExport: true,
  customThemesFolder: CUSTOM_THEMES_DIR,
};

/** Normalize a user-entered folder to a vault-relative path ("" = vault root). */
export function normalizeExportFolder(raw: string): string {
  const trimmed = String(raw ?? "").trim().replace(/^\/+|\/+$/g, "");
  return trimmed ? normalizePath(trimmed) : "";
}

export class ReadoutSettingTab extends PluginSettingTab {
  plugin: ReadoutPlugin;

  constructor(plugin: ReadoutPlugin) {
    super(plugin.app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("导出文件夹")
      .setDesc(`「导出 HTML / PDF」写入的文件夹，相对 vault 根目录；留空则写到根目录。默认：${DEFAULT_SETTINGS.exportFolder}`)
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.exportFolder)
          .setValue(this.plugin.settings.exportFolder)
          .onChange(async (value) => {
            this.plugin.settings.exportFolder = normalizeExportFolder(value);
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("导出 HTML 内嵌图表引擎")
      .setDesc("开（默认）：把本文使用的图表引擎打包进 HTML，离线和无代理环境可看图表。关：引用同版本 CDN，文件小，但打开时需要联网且可访问 jsDelivr。「导出 PDF」始终内嵌，不受此项影响。")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.embedPlotlyInExport).onChange(async (value) => {
          this.plugin.settings.embedPlotlyInExport = value;
          await this.plugin.saveSettings();
        })
      );

    new Setting(containerEl)
      .setName("自定义主题文件夹")
      .setDesc(`扫描自定义主题 JSON 的文件夹，相对 vault 根目录（修改后重载插件生效）。默认：${DEFAULT_SETTINGS.customThemesFolder}`)
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SETTINGS.customThemesFolder)
          .setValue(this.plugin.settings.customThemesFolder)
          .onChange(async (value) => {
            this.plugin.settings.customThemesFolder = normalizeExportFolder(value) || DEFAULT_SETTINGS.customThemesFolder;
            await this.plugin.saveSettings();
          })
      );
  }
}
