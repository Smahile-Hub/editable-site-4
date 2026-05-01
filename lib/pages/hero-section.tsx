"use client";

import type { FrameViewportPreset } from "@/lib/editor/types";

export type HeroClipShape =
  | "none"
  | "diagonal-right"
  | "diagonal-left"
  | "arrow-down"
  | "chevron-up"
  | "trapezoid";

export type HeroProps = {
  viewport?: FrameViewportPreset;
  editor?: unknown;
  // Background
  bgType: "solid" | "gradient" | "image";
  bgColor: string;
  bgGradient: string;
  bgImageUrl?: string;
  bgImageFit?: "cover" | "contain";
  bgImagePosition?: string;
  // Overlay
  overlayColor?: string;
  overlayOpacity?: number;
  // Size
  minHeight: number;
  tabletMinHeight?: number;
  mobileMinHeight?: number;
  // Spacing
  paddingTop?: number;
  paddingBottom?: number;
  // Shape
  clipShape?: HeroClipShape;
  clipDepth?: number;
  borderRadius?: number;
  // Gradient builder (stored alongside bgGradient so pickers stay in sync)
  gradientAngle?: number;
  gradientFrom?: string;
  gradientTo?: string;
  // Legacy content props (unused in canvas mode but kept for type compat)
  eyebrow?: string;
  heading?: string;
  body?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  imageUrl?: string;
  imageAlt?: string;
};

export const HERO_DEFAULTS: HeroProps = {
  bgType: "gradient",
  bgColor: "#0f172a",
  bgGradient: "linear-gradient(135deg,#020617 0%,#0f172a 50%,#1e3a5f 100%)",
  bgImageUrl: "",
  bgImageFit: "cover",
  bgImagePosition: "center",
  overlayColor: "#020617",
  overlayOpacity: 0,
  minHeight: 600,
  tabletMinHeight: 560,
  mobileMinHeight: 720,
  paddingTop: 0,
  paddingBottom: 0,
  clipShape: "none",
  clipDepth: 60,
  borderRadius: 0,
  gradientAngle: 135,
  gradientFrom: "#020617",
  gradientTo: "#1e3a5f",
  heading: "Hero",
};

function merge(raw: Partial<HeroProps>): HeroProps {
  return { ...HERO_DEFAULTS, ...raw } as HeroProps;
}

function getClipPath(shape: HeroClipShape, depth: number): string | undefined {
  if (shape === "none") return undefined;
  const d = Math.max(0, depth);
  switch (shape) {
    case "diagonal-right":
      return `polygon(0 0, 100% 0, 100% calc(100% - ${d}px), 0 100%)`;
    case "diagonal-left":
      return `polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - ${d}px))`;
    case "arrow-down":
      return `polygon(0 0, 100% 0, 100% calc(100% - ${d}px), 50% 100%, 0 calc(100% - ${d}px))`;
    case "chevron-up":
      return `polygon(0 ${d}px, 50% 0, 100% ${d}px, 100% 100%, 0 100%)`;
    case "trapezoid":
      return `polygon(${d}px 0, calc(100% - ${d}px) 0, 100% 100%, 0 100%)`;
    default:
      return undefined;
  }
}

export function HeroSection(rawProps: Partial<HeroProps>) {
  const p = merge(rawProps);
  const minHeight =
    p.viewport === "mobile"
      ? (p.mobileMinHeight ?? p.minHeight)
      : p.viewport === "tablet"
      ? (p.tabletMinHeight ?? p.minHeight)
      : p.minHeight;

  const hasImage = p.bgType === "image" && Boolean(p.bgImageUrl?.trim());
  const overlayOpacity = Math.max(0, Math.min(1, p.overlayOpacity ?? 0));
  const clipPath = getClipPath(p.clipShape ?? "none", p.clipDepth ?? 60);
  const br = p.borderRadius ?? 0;

  const background =
    p.bgType === "gradient" ? p.bgGradient : p.bgColor;

  return (
    <section
      style={{
        position: "relative",
        overflow: "hidden",
        background,
        minHeight,
        paddingTop: p.paddingTop ?? 0,
        paddingBottom: p.paddingBottom ?? 0,
        clipPath,
        borderRadius: br > 0 ? `0 0 ${br}px ${br}px` : undefined,
        boxSizing: "border-box",
      }}
    >
      {hasImage && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `url("${p.bgImageUrl}")`,
            backgroundPosition: p.bgImagePosition || "center",
            backgroundRepeat: "no-repeat",
            backgroundSize: p.bgImageFit ?? "cover",
          }}
        />
      )}
      {overlayOpacity > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background: p.overlayColor ?? "#020617",
            opacity: overlayOpacity,
          }}
        />
      )}
    </section>
  );
}
