import {
  ViewPlugin,
  Decoration,
  DecorationSet,
  EditorView,
  ViewUpdate,
} from "@codemirror/view";
import { RangeSetBuilder } from "@codemirror/state";
import { parseLimitSections } from "./limitParser";

const EXCEEDED_CLASS = "section-limit-exceeded";

interface PluginWithSettings {
  settings: { countCompleted: boolean };
}

function limitDecorationPlugin(plugin: PluginWithSettings) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      plugin: PluginWithSettings;
      private lastConfigKey: string;

      constructor(view: EditorView) {
        this.plugin = plugin;
        this.decorations = this.buildDecorations(view);
        this.lastConfigKey = JSON.stringify(this.plugin.settings);
      }

      update(update: ViewUpdate) {
        const configKey = JSON.stringify(this.plugin.settings);
        const configChanged = this.lastConfigKey !== configKey;

        if (update.docChanged || update.viewportChanged || configChanged) {
          if (configChanged) this.lastConfigKey = configKey;
          this.decorations = this.buildDecorations(update.view);
        }
      }

      private buildDecorations(view: EditorView): DecorationSet {
        const text = view.state.doc.toString();
        const { overLimitLines } = parseLimitSections(text, {
          countCompleted: this.plugin.settings.countCompleted,
        });

        if (overLimitLines.size === 0) {
          return Decoration.none;
        }

        const builder = new RangeSetBuilder<Decoration>();
        const lineDecoration = Decoration.line({
          class: EXCEEDED_CLASS,
        });

        for (let i = 0; i < view.state.doc.lines; i++) {
          if (overLimitLines.has(i)) {
            const line = view.state.doc.line(i + 1);
            builder.add(line.from, line.from, lineDecoration);
          }
        }

        return builder.finish();
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );
}

export { limitDecorationPlugin };
