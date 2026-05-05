import type { FreeElementType } from "@/lib/pages/types";

export type FrameViewportPreset = "desktop" | "tablet" | "mobile";

export type EditorLeftPanelTab = "pages" | "layers" | "assets";

export type EditorCanvasTool =
  | "select"
  | "hand"
  | "rectangle"
  | "vector"
  | "text"
  | "image"
  | "button";

export type EditorDrawTool = Exclude<
  EditorCanvasTool,
  "select" | "hand"
>;

export function isDrawTool(tool: EditorCanvasTool): tool is EditorDrawTool {
  return tool === "rectangle" || tool === "vector" || tool === "text" || tool === "image" || tool === "button";
}

export function drawToolToElementType(tool: EditorDrawTool): FreeElementType {
  return tool;
}

export interface EditorCamera {
  x: number;
  y: number;
  zoom: number;
}

export interface EditorFrameLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  viewport: FrameViewportPreset;
}

export interface EditorWorkspaceDocument {
  version: 1;
  camera: EditorCamera;
  frames: Record<string, EditorFrameLayout>;
  pageOrder: string[];
}

export interface EditorElementSelection {
  pageId: string;
  elementId: string;
  kind: "element" | "section";
}

export interface EditorFrameSectionMetric {
  id: string;
  type: string;
  label: string;
  top: number;
  height: number;
}

export interface EditorFrameLayoutReport {
  pageId: string;
  viewport: FrameViewportPreset;
  height: number;
  sections: EditorFrameSectionMetric[];
}

export type EditorPluginSlot =
  | "leftPanelTab"
  | "rightInspectorSection"
  | "bottomDockTool"
  | "pageContextAction";

export interface EditorPluginRegistrationContext {
  registerSlot: (slot: EditorPluginSlot, entry: { id: string; title: string }) => void;
}

export interface EditorPlugin {
  id: string;
  title: string;
  register: (context: EditorPluginRegistrationContext) => void;
}
