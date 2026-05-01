"use client";

import { useEffect } from "react";
import type { ElementInteraction } from "./types";
import { applyInitialState, buildKeyframes, playAnimation } from "./animation-helpers";

export function AnimationRunner() {
  useEffect(() => {
    // ── 1. Parse all elements with interactions ──────────────────────────────
    type Entry = { el: HTMLElement; ix: ElementInteraction };
    const rawEntries: Entry[] = [];

    document.querySelectorAll<HTMLElement>("[data-interactions]").forEach((el) => {
      try {
        const interactions: ElementInteraction[] = JSON.parse(
          el.dataset.interactions ?? "[]",
        );
        for (const ix of interactions) rawEntries.push({ el, ix });
      } catch {
        /* ignore malformed JSON */
      }
    });

    // ── 2. Apply initial hidden state before any observers fire ──────────────
    // This prevents scroll/load animations from briefly showing the end state.
    for (const { el, ix } of rawEntries) applyInitialState(el, ix);

    // ── 3. Compute stagger delays ─────────────────────────────────────────────
    // Group entries that opted into stagger by trigger:effect, sort by Y position,
    // then assign an incremental delay to each one.
    const staggerDelayMap = new Map<ElementInteraction, number>();
    const staggerCandidates = rawEntries.filter(
      (e) => e.ix.stagger && e.ix.effect && e.ix.trigger === "scroll-into-view",
    );
    if (staggerCandidates.length > 0) {
      // Group by effect so different effects don't get mixed ordering
      const groups = new Map<string, Entry[]>();
      for (const entry of staggerCandidates) {
        const key = entry.ix.effect ?? "";
        const g = groups.get(key) ?? [];
        g.push(entry);
        groups.set(key, g);
      }
      groups.forEach((group) => {
        group.sort(
          (a, b) =>
            a.el.getBoundingClientRect().top +
            window.scrollY -
            (b.el.getBoundingClientRect().top + window.scrollY),
        );
        group.forEach(({ ix }, i) => {
          staggerDelayMap.set(ix, i * (ix.stagger!));
        });
      });
    }

    // ── 4. Wire up all animations ─────────────────────────────────────────────
    const cleanups: (() => void)[] = [];
    const parallaxEntries: Entry[] = [];

    for (const { el, ix } of rawEntries) {
      // Parallax is continuous, handled separately
      if (ix.trigger === "scroll-parallax") {
        parallaxEntries.push({ el, ix });
        continue;
      }

      if (!ix.effect) continue;

      const kf = buildKeyframes(ix.effect, ix.distance ?? 48, ix.scale ?? 0.85);
      if (!kf.length) continue;

      const staggerExtra = staggerDelayMap.get(ix) ?? 0;
      const play = () => playAnimation(el, ix, staggerExtra);

      // Reverse keyframes for hover leave
      const playReverse = () =>
        el.animate([...kf].reverse(), {
          duration: (ix.duration ?? 0.5) * 1000,
          easing: ix.easing ?? "ease-out",
          fill: "forwards",
        });

      if (ix.trigger === "page-load") {
        play();
      } else if (ix.trigger === "scroll-into-view") {
        const observer = new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                play();
                observer.unobserve(el);
              }
            });
          },
          { threshold: 0.12 },
        );
        observer.observe(el);
        cleanups.push(() => observer.disconnect());
      } else if (ix.trigger === "hover") {
        // Track current animation so enter/leave can cancel each other
        let activeAnim: Animation | null = null;
        const enter = () => {
          activeAnim?.cancel();
          activeAnim = play();
        };
        const leave = () => {
          if (!ix.reverseOnLeave) return;
          activeAnim?.cancel();
          activeAnim = playReverse();
        };
        el.addEventListener("mouseenter", enter);
        el.addEventListener("mouseleave", leave);
        cleanups.push(() => {
          el.removeEventListener("mouseenter", enter);
          el.removeEventListener("mouseleave", leave);
        });
      } else if (ix.trigger === "click") {
        el.addEventListener("click", play);
        cleanups.push(() => el.removeEventListener("click", play));
      }
    }

    // ── 5. Scroll-parallax ────────────────────────────────────────────────────
    if (parallaxEntries.length > 0) {
      let rafId: number;
      const onScroll = () => {
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const scrollY = window.scrollY;
          const scrollX = window.scrollX;
          for (const { el, ix } of parallaxEntries) {
            const speed = ix.parallaxSpeed ?? 0.3;
            el.style.transform =
              (ix.parallaxAxis ?? "y") === "y"
                ? `translateY(${scrollY * speed}px)`
                : `translateX(${scrollX * speed}px)`;
          }
        });
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll(); // apply immediately at current scroll position
      cleanups.push(() => {
        window.removeEventListener("scroll", onScroll);
        cancelAnimationFrame(rafId);
      });
    }

    return () => cleanups.forEach((c) => c());
  }, []);

  return null;
}
