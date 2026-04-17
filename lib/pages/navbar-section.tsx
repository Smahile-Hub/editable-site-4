"use client";

import { useState } from "react";
import type { CSSProperties } from "react";

import type { FrameViewportPreset } from "@/lib/editor/types";

// ─── Types ─────────────────────────────────────────────────────────────────────
// The NavbarSection is now a CONTAINER ONLY.
// Desktop layout (logo, links, CTA) = free canvas elements placed inside the
// section via sectionId.  The section itself only provides:
//   • The background bar (colour, border, height, sticky)
//   • The mobile hamburger button + dropdown (rendered here because it needs useState)
//
// Link props are kept so the mobile dropdown can populate itself without
// relying on the canvas elements (which are hidden on mobile).

export type NavbarProps = {
  viewport?: FrameViewportPreset;
  // Background
  bgColor: string;
  borderBottom: string;
  borderColor: string;
  sticky: string;
  // Container sizing
  height: number;
  paddingX: number;
  // Mobile menu styling
  mobileMenuBg: string;
  hamburgerColor: string;
  // Mobile dropdown links (used by hamburger menu)
  linkOneLabel: string;
  linkOneHref: string;
  linkTwoLabel: string;
  linkTwoHref: string;
  linkThreeLabel: string;
  linkThreeHref: string;
  linkFourLabel: string;
  linkFourHref: string;
  linkFiveLabel: string;
  linkFiveHref: string;
  linkSixLabel: string;
  linkSixHref: string;
  // Mobile CTA
  ctaShow: string;
  ctaLabel: string;
  ctaHref: string;
  ctaBg: string;
  ctaColor: string;
  ctaBorderRadius: number;
  ctaPaddingX: number;
  ctaPaddingY: number;
  ctaFontSize: number;
  ctaFontWeight: string;
};

export const NAVBAR_DEFAULTS: NavbarProps = {
  bgColor:         "#0f172a",
  borderBottom:    "yes",
  borderColor:     "#1e293b",
  sticky:          "no",
  height:          72,
  paddingX:        24,
  mobileMenuBg:    "#0f172a",
  hamburgerColor:  "#ffffff",
  linkOneLabel:    "Home",
  linkOneHref:     "/",
  linkTwoLabel:    "About",
  linkTwoHref:     "/about",
  linkThreeLabel:  "Services",
  linkThreeHref:   "/services",
  linkFourLabel:   "",
  linkFourHref:    "",
  linkFiveLabel:   "",
  linkFiveHref:    "",
  linkSixLabel:    "",
  linkSixHref:     "",
  ctaShow:         "yes",
  ctaLabel:        "Get started",
  ctaHref:         "#",
  ctaBg:           "#3b82f6",
  ctaColor:        "#ffffff",
  ctaBorderRadius: 99,
  ctaPaddingX:     18,
  ctaPaddingY:     9,
  ctaFontSize:     14,
  ctaFontWeight:   "semibold",
};

const FONT_WEIGHT: Record<string, number> = {
  normal: 400, medium: 500, semibold: 600, bold: 700,
};

function merge(raw: Partial<NavbarProps>): NavbarProps {
  return { ...NAVBAR_DEFAULTS, ...raw } as NavbarProps;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function NavbarSection(rawProps: NavbarProps) {
  const [open, setOpen] = useState(false);
  const p = merge(rawProps);
  const isAutoViewport = p.viewport === undefined;
  const isMobileViewport = p.viewport === "mobile";

  const links = [
    { label: p.linkOneLabel,   href: p.linkOneHref   },
    { label: p.linkTwoLabel,   href: p.linkTwoHref   },
    { label: p.linkThreeLabel, href: p.linkThreeHref },
    { label: p.linkFourLabel,  href: p.linkFourHref  },
    { label: p.linkFiveLabel,  href: p.linkFiveHref  },
    { label: p.linkSixLabel,   href: p.linkSixHref   },
  ].filter((l) => l.label.trim() !== "");

  const ctaStyle: CSSProperties = {
    display:         "inline-flex",
    alignItems:      "center",
    backgroundColor: p.ctaBg,
    color:           p.ctaColor,
    borderRadius:    Number(p.ctaBorderRadius),
    padding:         `${Number(p.ctaPaddingY)}px ${Number(p.ctaPaddingX)}px`,
    fontSize:        Number(p.ctaFontSize),
    fontWeight:      FONT_WEIGHT[p.ctaFontWeight] ?? 600,
    textDecoration:  "none",
    whiteSpace:      "nowrap",
    marginTop:       16,
  };

  const barStyle: CSSProperties = {
    position:        p.sticky === "yes" ? "sticky" : "relative",
    top:             p.sticky === "yes" ? 0 : undefined,
    zIndex:          p.sticky === "yes" ? 50 : undefined,
    backgroundColor: p.bgColor,
    borderBottom:    p.borderBottom === "yes" ? `1px solid ${p.borderColor}` : "none",
    minHeight:       Number(p.height),
    // overflow must be visible so canvas elements scoped to this section
    // can extend slightly outside the bar (e.g. dropdowns).
    overflow:        "visible",
  };

  return (
    <header style={barStyle}>
      {/* ── Hamburger button — auto on public pages, simulated in editor mobile preview ── */}
      <div
        className={isAutoViewport ? "md:hidden" : undefined}
        style={{
          position:   "absolute",
          top:        0,
          right:      Number(p.paddingX),
          height:     Number(p.height),
          display:    isAutoViewport ? "flex" : isMobileViewport ? "flex" : "none",
          alignItems: "center",
          zIndex:     30,
        }}
      >
        <button
          aria-label="Toggle menu"
          style={{
            background:     "none",
            border:         "none",
            cursor:         "pointer",
            padding:        4,
            display:        "flex",
            flexDirection:  "column",
            gap:            5,
          }}
          onClick={(event) => {
            event.stopPropagation();
            setOpen((v) => !v);
          }}
        >
          {/* Three-bar → X animation */}
          <span style={{ display: "block", width: 22, height: 2, background: p.hamburgerColor, borderRadius: 2, transition: "transform .2s", transform: open ? "translateY(7px) rotate(45deg)" : "none" }} />
          <span style={{ display: "block", width: 22, height: 2, background: p.hamburgerColor, borderRadius: 2, transition: "opacity .2s",   opacity:   open ? 0 : 1 }} />
          <span style={{ display: "block", width: 22, height: 2, background: p.hamburgerColor, borderRadius: 2, transition: "transform .2s", transform: open ? "translateY(-7px) rotate(-45deg)" : "none" }} />
        </button>
      </div>

      {/* ── Mobile dropdown menu ── */}
      {open && (
        <div
          className={isAutoViewport ? "md:hidden" : undefined}
          style={{
            position:        "absolute",
            top:             Number(p.height),
            left:            0,
            right:           0,
            backgroundColor: p.mobileMenuBg,
            borderTop:       `1px solid ${p.borderColor}`,
            padding:         `8px ${Number(p.paddingX)}px 20px`,
            zIndex:          30,
            display:         isAutoViewport ? undefined : isMobileViewport ? "block" : "none",
          }}
          onClick={(event) => event.stopPropagation()}
        >
          {links.map((link, i) => (
            <a
              key={i}
              href={link.href || "#"}
              style={{
                display:      "block",
                padding:      "11px 0",
                borderBottom: `1px solid ${p.borderColor}`,
                color:        "#94a3b8",
                textDecoration: "none",
                fontSize:     14,
              }}
              onClick={() => setOpen(false)}
            >
              {link.label}
            </a>
          ))}
          {p.ctaShow === "yes" && p.ctaLabel && (
            <a href={p.ctaHref || "#"} style={ctaStyle} onClick={() => setOpen(false)}>
              {p.ctaLabel}
            </a>
          )}
        </div>
      )}

      {/* Desktop layout is provided entirely by canvas free elements (sectionId-scoped). */}
      {/* Nothing is rendered here on desktop — the section provides background only.   */}
    </header>
  );
}
