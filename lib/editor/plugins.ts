import type {
  EditorPlugin,
  EditorPluginRegistrationContext,
  EditorPluginSlot,
} from "./types";

type SlotEntry = {
  id: string;
  title: string;
};

export interface EditorPluginRegistry {
  slots: Record<EditorPluginSlot, SlotEntry[]>;
  registerPlugin: (plugin: EditorPlugin) => void;
}

export function createEditorPluginRegistry(): EditorPluginRegistry {
  const slots: Record<EditorPluginSlot, SlotEntry[]> = {
    leftPanelTab: [],
    rightInspectorSection: [],
    bottomDockTool: [],
    pageContextAction: [],
  };

  const context: EditorPluginRegistrationContext = {
    registerSlot(slot, entry) {
      slots[slot].push(entry);
    },
  };

  return {
    slots,
    registerPlugin(plugin) {
      plugin.register(context);
    },
  };
}
