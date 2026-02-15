import { App, MarkdownView, Plugin, PluginSettingTab, Setting } from "obsidian";
import { EditorView } from "@codemirror/view";
import { limitDecorationPlugin } from "./limitDecoration";

export interface SectionLimitSettings {
  countCompleted: boolean;
  useThemeColor: boolean;
  customColor: string;
  opacity: number;
}

const DEFAULT_SETTINGS: SectionLimitSettings = {
  countCompleted: false,
  useThemeColor: true,
  customColor: "#e03e3e",
  opacity: 12,
};

const STYLE_ID = "section-limit-custom-styles";

export default class SectionLimitPlugin extends Plugin {
  settings: SectionLimitSettings;

  async onload() {
    await this.loadSettings();
    this.applyStyles();
    this.addSettingTab(new SectionLimitSettingTab(this.app, this));
    this.registerEditorExtension(limitDecorationPlugin(this));
  }

  onunload() {
    document.getElementById(STYLE_ID)?.remove();
  }

  private applyStyles() {
    let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      document.head.appendChild(el);
    }
    const color = this.settings.useThemeColor
      ? "var(--background-modifier-error)"
      : this.settings.customColor;
    el.textContent = `.cm-line.section-limit-exceeded { background: color-mix(in srgb, ${color} ${this.settings.opacity}%, transparent); }`;
  }

  async loadSettings() {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.applyStyles();
    this.refreshAllEditors();
  }

  private refreshAllEditors() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (view instanceof MarkdownView && view.getMode() === "source") {
        const cmEl = view.contentEl.querySelector(".cm-editor") ?? view.contentEl;
        const cmView = EditorView.findFromDOM(cmEl as HTMLElement);
        if (cmView) {
          cmView.dispatch({});
        }
      }
    });
  }
}

class SectionLimitSettingTab extends PluginSettingTab {
  plugin: SectionLimitPlugin;

  constructor(app: App, plugin: SectionLimitPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;

    containerEl.empty();

    new Setting(containerEl)
      .setName("Count completed tasks")
      .setDesc(
        "When enabled, both unchecked [ ] and checked [x] tasks count toward the limit. When disabled, only unchecked tasks count."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.countCompleted)
          .onChange(async (value) => {
            this.plugin.settings.countCompleted = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Over-limit highlight")
      .setHeading();

    new Setting(containerEl)
      .setName("Use theme color")
      .setDesc(
        "Use your theme's error color for the highlight. Turn off to pick a custom color."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.useThemeColor)
          .onChange(async (value) => {
            this.plugin.settings.useThemeColor = value;
            await this.plugin.saveSettings();
            this.display();
          })
      );

    if (!this.plugin.settings.useThemeColor) {
      new Setting(containerEl)
        .setName("Highlight color")
        .setDesc("Color for lines that exceed the section limit.")
        .addColorPicker((color) =>
          color
            .setValue(this.plugin.settings.customColor)
            .onChange(async (value) => {
              this.plugin.settings.customColor = value;
              await this.plugin.saveSettings();
            })
        );
    }

    new Setting(containerEl)
      .setName("Highlight opacity")
      .setDesc(
        "How visible the highlight is. Lower = more subtle, higher = more noticeable."
      )
      .addSlider((slider) =>
        slider
          .setLimits(5, 100, 5)
          .setValue(this.plugin.settings.opacity)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.opacity = value;
            await this.plugin.saveSettings();
          })
      );
  }
}
