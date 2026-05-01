import type { AnimationEffect, ElementInteraction } from "./types";

export function buildKeyframes(
  effect: AnimationEffect,
  distance = 48,
  scale = 0.85,
): Keyframe[] {
  switch (effect) {
    case "fade-in":
      return [{ opacity: 0 }, { opacity: 1 }];
    case "slide-up":
      return [
        { opacity: 0, transform: `translateY(${distance}px)` },
        { opacity: 1, transform: "translateY(0)" },
      ];
    case "slide-down":
      return [
        { opacity: 0, transform: `translateY(-${distance}px)` },
        { opacity: 1, transform: "translateY(0)" },
      ];
    case "slide-left":
      return [
        { opacity: 0, transform: `translateX(${distance}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ];
    case "slide-right":
      return [
        { opacity: 0, transform: `translateX(-${distance}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ];
    case "scale-up":
      return [
        { opacity: 0, transform: `scale(${scale})` },
        { opacity: 1, transform: "scale(1)" },
      ];
    case "bounce":
      return [
        { transform: "scale(1)",    offset: 0   },
        { transform: "scale(1.18)", offset: 0.3 },
        { transform: "scale(0.92)", offset: 0.6 },
        { transform: "scale(1.05)", offset: 0.8 },
        { transform: "scale(1)",    offset: 1   },
      ];
    case "pulse":
      return [
        { opacity: 1, transform: "scale(1)",    offset: 0   },
        { opacity: 0.65, transform: "scale(0.96)", offset: 0.5 },
        { opacity: 1, transform: "scale(1)",    offset: 1   },
      ];
    default:
      return [];
  }
}

// Set element to its pre-animation hidden state so it doesn't flash before playing.
// Only applied for scroll-into-view and page-load triggers.
export function applyInitialState(el: HTMLElement, ix: ElementInteraction): void {
  if (!ix.effect) return;
  if (ix.trigger !== "scroll-into-view" && ix.trigger !== "page-load") return;
  const d = ix.distance ?? 48;
  const s = ix.scale ?? 0.85;
  switch (ix.effect) {
    case "fade-in":
      el.style.opacity = "0";
      break;
    case "slide-up":
      el.style.opacity = "0";
      el.style.transform = `translateY(${d}px)`;
      break;
    case "slide-down":
      el.style.opacity = "0";
      el.style.transform = `translateY(-${d}px)`;
      break;
    case "slide-left":
      el.style.opacity = "0";
      el.style.transform = `translateX(${d}px)`;
      break;
    case "slide-right":
      el.style.opacity = "0";
      el.style.transform = `translateX(-${d}px)`;
      break;
    case "scale-up":
      el.style.opacity = "0";
      el.style.transform = `scale(${s})`;
      break;
    // bounce / pulse: start fully visible
  }
}

export function playAnimation(
  el: HTMLElement,
  ix: ElementInteraction,
  extraDelay = 0,
): Animation | null {
  if (!ix.effect) return null;
  const kf = buildKeyframes(ix.effect, ix.distance ?? 48, ix.scale ?? 0.85);
  if (!kf.length) return null;
  return el.animate(kf, {
    duration: (ix.duration ?? 0.5) * 1000,
    delay: ((ix.delay ?? 0) + extraDelay) * 1000,
    easing: ix.easing ?? "ease-out",
    fill: ix.loop ? "none" : "forwards",
    iterations: ix.loop ? Infinity : 1,
  });
}
