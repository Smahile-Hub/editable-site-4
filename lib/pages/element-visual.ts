import type { CSSProperties } from "react";

import type {
  ElementBlendMode,
  ElementClipShape,
  FreeElement,
  ResponsiveElementOverride,
} from "./types";

export const CLIP_SHAPE_OPTIONS: Array<{ label: string; value: ElementClipShape }> = [
  { label: "None", value: "none" },
  { label: "Circle", value: "circle" },
  { label: "Ellipse", value: "ellipse" },
  { label: "Diamond", value: "diamond" },
  { label: "Diagonal R", value: "diagonal-right" },
  { label: "Diagonal L", value: "diagonal-left" },
  { label: "Bevel", value: "bevel" },
  { label: "Blob", value: "blob" },
];

export const BLEND_MODE_OPTIONS: Array<{ label: string; value: ElementBlendMode }> = [
  { label: "Normal", value: "normal" },
  { label: "Multiply", value: "multiply" },
  { label: "Screen", value: "screen" },
  { label: "Overlay", value: "overlay" },
  { label: "Darken", value: "darken" },
  { label: "Lighten", value: "lighten" },
  { label: "Color dodge", value: "color-dodge" },
  { label: "Color burn", value: "color-burn" },
  { label: "Hard light", value: "hard-light" },
  { label: "Soft light", value: "soft-light" },
  { label: "Difference", value: "difference" },
  { label: "Exclusion", value: "exclusion" },
  { label: "Hue", value: "hue" },
  { label: "Saturation", value: "saturation" },
  { label: "Color", value: "color" },
  { label: "Luminosity", value: "luminosity" },
];

export function getClipPath(
  shape?: ElementClipShape,
  customClipPath?: string,
): string | undefined {
  const custom = customClipPath?.trim();
  if (custom) return custom;

  switch (shape) {
    case "circle":
      return "circle(50% at 50% 50%)";
    case "ellipse":
      return "ellipse(50% 42% at 50% 50%)";
    case "diamond":
      return "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)";
    case "diagonal-right":
      return "polygon(0 0, 100% 0, 86% 100%, 0 100%)";
    case "diagonal-left":
      return "polygon(14% 0, 100% 0, 100% 100%, 0 100%)";
    case "bevel":
      return "polygon(10% 0, 100% 0, 90% 100%, 0 100%)";
    case "blob":
      return "polygon(8% 20%, 33% 4%, 70% 8%, 94% 30%, 86% 78%, 58% 98%, 20% 90%, 3% 56%)";
    default:
      return undefined;
  }
}

export function buildElementVisualStyle(
  element: FreeElement,
  override?: ResponsiveElementOverride,
): CSSProperties {
  const rotation = override?.rotation ?? element.rotation ?? 0;
  const clipPath = getClipPath(
    override?.clipShape ?? element.clipShape,
    override?.customClipPath ?? element.customClipPath,
  );
  const boxShadow = override?.boxShadow ?? element.boxShadow;
  const filterBlur = override?.filterBlur ?? element.filterBlur ?? 0;
  const backdropBlur = override?.backdropBlur ?? element.backdropBlur ?? 0;
  const mixBlendMode = override?.mixBlendMode ?? element.mixBlendMode ?? "normal";

  return {
    transform: rotation ? `rotate(${rotation}deg)` : undefined,
    transformOrigin: rotation ? "50% 50%" : undefined,
    clipPath,
    overflow: clipPath ? "hidden" : undefined,
    boxShadow: boxShadow?.trim() || undefined,
    filter: filterBlur > 0 ? `blur(${filterBlur}px)` : undefined,
    backdropFilter: backdropBlur > 0 ? `blur(${backdropBlur}px)` : undefined,
    mixBlendMode: mixBlendMode === "normal" ? undefined : mixBlendMode,
  };
}
