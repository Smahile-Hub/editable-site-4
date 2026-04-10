import type { EditorCamera, FrameViewportPreset } from "./types";

export const MIN_EDITOR_ZOOM = 0.1;
export const MAX_EDITOR_ZOOM = 4;

export const DEFAULT_FRAME_WIDTH = 1440;
export const DEFAULT_FRAME_HEIGHT = 960;
export const FRAME_HEADER_HEIGHT = 56;

export const FRAME_VIEWPORTS: Record<
  FrameViewportPreset,
  { label: string; shortLabel: string; width: number }
> = {
  desktop: {
    label: "Desktop",
    shortLabel: "D",
    width: 1440,
  },
  tablet: {
    label: "Tablet",
    shortLabel: "T",
    width: 834,
  },
  mobile: {
    label: "Mobile",
    shortLabel: "M",
    width: 390,
  },
};

export const DEFAULT_EDITOR_CAMERA: EditorCamera = {
  x: 220,
  y: 140,
  zoom: 0.18,
};

export function getFrameWidthForViewport(viewport: FrameViewportPreset) {
  return FRAME_VIEWPORTS[viewport].width;
}
