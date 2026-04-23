"use client";

import type { FrameViewportPreset } from "@/lib/editor/types";

export type HeroProps = {
  viewport?: FrameViewportPreset;
  bgType: "solid" | "gradient";
  bgColor: string;
  bgGradient: string;
  minHeight: number;
};

export const HERO_DEFAULTS: HeroProps = {
  bgType: "gradient",
  bgColor: "#0f172a",
  bgGradient: "linear-gradient(135deg,#020617 0%,#0f172a 50%,#1e3a5f 100%)",
  minHeight: 600,
};

function merge(raw: Partial<HeroProps>): HeroProps {
  return { ...HERO_DEFAULTS, ...raw } as HeroProps;
}

export function HeroSection(rawProps: Partial<HeroProps>) {
  const p = merge(rawProps);
  return (
    <section
      style={{
        position: "relative",
        overflow: "hidden",
        background: p.bgType === "gradient" ? p.bgGradient : p.bgColor,
        minHeight: p.minHeight,
        boxSizing: "border-box",
      }}
    />
  );
}
