"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

import type { FrameViewportPreset } from "@/lib/editor/types";

type NavbarEditorContext = {
  enabled: boolean;
  isSelectTool: boolean;
  selected: boolean;
  zoom: number;
  selectedSubTarget?: { kind: string; index?: number } | null;
  onSelect: () => void;
  onSubTargetSelect: (target: { kind: string; index?: number } | null) => void;
  onPropsChange: (
    updates: Record<string, unknown>,
    options?: { skipHistory?: boolean },
  ) => void;
  onInteractionStart: () => void;
  onInteractionCommit: () => void;
};

type NavbarInteraction =
  | null
  | {
      kind: "hamburger";
      startClientX: number;
      startClientY: number;
      startX: number;
      startY: number;
    }
  | {
      kind: "menu";
      startClientX: number;
      startClientY: number;
      startX: number;
      startY: number;
    }
  | {
      kind: "menu-width";
      startClientX: number;
      startWidth: number;
    }
  | {
      kind: "link";
      startClientY: number;
      startIndex: number;
      links: NavbarLink[];
    };

type NavbarLink = {
  href: string;
  label: string;
};

const LINK_KEYS = [
  { label: "linkOneLabel", href: "linkOneHref" },
  { label: "linkTwoLabel", href: "linkTwoHref" },
  { label: "linkThreeLabel", href: "linkThreeHref" },
  { label: "linkFourLabel", href: "linkFourHref" },
  { label: "linkFiveLabel", href: "linkFiveHref" },
  { label: "linkSixLabel", href: "linkSixHref" },
  { label: "linkSevenLabel", href: "linkSevenHref" },
  { label: "linkEightLabel", href: "linkEightHref" },
  { label: "linkNineLabel", href: "linkNineHref" },
  { label: "linkTenLabel", href: "linkTenHref" },
] as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function moveItem<T>(items: T[], from: number, to: number) {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function getLinkFieldUpdates(links: NavbarLink[]) {
  const next = [...links];
  while (next.length < LINK_KEYS.length) {
    next.push({ label: "", href: "" });
  }

  return Object.fromEntries(
    LINK_KEYS.flatMap((keys, index) => [
      [keys.label, next[index]?.label ?? ""],
      [keys.href, next[index]?.href ?? ""],
    ]),
  );
}

function readLinks(props: NavbarProps) {
  return LINK_KEYS.map((keys) => ({
    label: (props[keys.label] ?? "").trim(),
    href: props[keys.href] ?? "",
  })).filter((link) => link.label.length > 0);
}

function getMenuAnimation(type: string): CSSProperties {
  switch (type) {
    case "fade":
      return { animation: "cms-navbar-fade 180ms ease-out" };
    case "scale":
      return {
        animation: "cms-navbar-scale 180ms ease-out",
        transformOrigin: "top center",
      };
    case "slide":
      return { animation: "cms-navbar-slide 180ms ease-out" };
    default:
      return {};
  }
}

function renderIconGlyph({
  icon,
  color,
  barWidth,
  barHeight,
  gap,
  radius,
}: {
  icon: string;
  color: string;
  barWidth: number;
  barHeight: number;
  gap: number;
  radius: number;
}) {
  const lineStyle: CSSProperties = {
    display: "block",
    width: barWidth,
    height: barHeight,
    background: color,
    borderRadius: radius,
  };
  const dotSize = Math.max(5, barHeight * 2.4);
  const cellSize = Math.max(5, Math.min(12, barWidth / 3));

  switch (icon) {
    case "x":
      return (
        <div
          style={{
            position: "relative",
            width: barWidth,
            height: barWidth,
          }}
        >
          <span
            style={{
              ...lineStyle,
              position: "absolute",
              left: 0,
              top: "50%",
              transform: "translateY(-50%) rotate(45deg)",
              transformOrigin: "center",
            }}
          />
          <span
            style={{
              ...lineStyle,
              position: "absolute",
              left: 0,
              top: "50%",
              transform: "translateY(-50%) rotate(-45deg)",
              transformOrigin: "center",
            }}
          />
        </div>
      );
    case "plus":
      return (
        <div
          style={{
            position: "relative",
            width: barWidth,
            height: barWidth,
          }}
        >
          <span
            style={{
              ...lineStyle,
              position: "absolute",
              left: 0,
              top: "50%",
              transform: "translateY(-50%)",
            }}
          />
          <span
            style={{
              ...lineStyle,
              position: "absolute",
              left: "50%",
              top: 0,
              width: barHeight,
              height: barWidth,
              transform: "translateX(-50%)",
            }}
          />
        </div>
      );
    case "minus":
      return <span style={lineStyle} />;
    case "dots":
      return (
        <div style={{ display: "flex", alignItems: "center", gap }}>
          {Array.from({ length: 3 }).map((_, index) => (
            <span
              key={`dot-${index}`}
              style={{
                width: dotSize,
                height: dotSize,
                borderRadius: 999,
                background: color,
                display: "block",
              }}
            />
          ))}
        </div>
      );
    case "grid":
      return (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(2, ${cellSize}px)`,
            gap: Math.max(3, Math.round(gap * 0.75)),
          }}
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <span
              key={`cell-${index}`}
              style={{
                width: cellSize,
                height: cellSize,
                borderRadius: Math.min(radius, 4),
                background: color,
                display: "block",
              }}
            />
          ))}
        </div>
      );
    case "bars":
    default:
      return (
        <div style={{ display: "flex", flexDirection: "column", gap }}>
          <span style={lineStyle} />
          <span style={lineStyle} />
          <span style={lineStyle} />
        </div>
      );
  }
}

export type NavbarProps = {
  viewport?: FrameViewportPreset;
  editor?: NavbarEditorContext;
  bgColor: string;
  borderBottom: string;
  borderColor: string;
  sticky: string;
  height: number;
  paddingX: number;
  mobileMenuBg: string;
  mobileMenuTextColor: string;
  mobileMenuBorderColor: string;
  mobileMenuBorderWidth: number;
  mobileMenuBorderRadius: number;
  mobileMenuWidth: number;
  mobileMenuOffsetX: number;
  mobileMenuOffsetY: number;
  mobileMenuPaddingX: number;
  mobileMenuPaddingY: number;
  mobileMenuGap: number;
  mobileMenuShadow: string;
  mobileMenuAnchor: string;
  mobileMenuTextAlign: string;
  mobileMenuLinkFontSize: number;
  mobileMenuLinkFontWeight: string;
  mobileMenuLinkPaddingY: number;
  mobileMenuDivider: string;
  mobileMenuLinkJustify: string;
  mobileMenuDirection: string;
  mobileMenuCtaPlacement: string;
  mobileMenuAnimation: string;
  mobileMenuX: number;
  mobileMenuY: number;
  hamburgerColor: string;
  hamburgerOpenColor: string;
  hamburgerClosedIcon: string;
  hamburgerOpenIcon: string;
  hamburgerBarWidth: number;
  hamburgerBarHeight: number;
  hamburgerGap: number;
  hamburgerBorderRadius: number;
  hamburgerButtonSize: number;
  hamburgerButtonBg: string;
  hamburgerOpenButtonBg: string;
  hamburgerButtonBorderColor: string;
  hamburgerOpenButtonBorderColor: string;
  hamburgerButtonBorderWidth: number;
  hamburgerButtonRadius: number;
  hamburgerShadow: string;
  hamburgerAnchor: string;
  hamburgerOffsetX: number;
  hamburgerOffsetY: number;
  hamburgerX: number;
  hamburgerY: number;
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
  linkSevenLabel: string;
  linkSevenHref: string;
  linkEightLabel: string;
  linkEightHref: string;
  linkNineLabel: string;
  linkNineHref: string;
  linkTenLabel: string;
  linkTenHref: string;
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
  linkActiveColor: string;
};

export const NAVBAR_DEFAULTS: NavbarProps = {
  bgColor: "#0f172a",
  borderBottom: "yes",
  borderColor: "#1e293b",
  sticky: "no",
  height: 72,
  paddingX: 24,
  mobileMenuBg: "#0f172a",
  mobileMenuTextColor: "#ffffff",
  mobileMenuBorderColor: "#1e293b",
  mobileMenuBorderWidth: 1,
  mobileMenuBorderRadius: 24,
  mobileMenuWidth: 0,
  mobileMenuOffsetX: 0,
  mobileMenuOffsetY: 0,
  mobileMenuPaddingX: 24,
  mobileMenuPaddingY: 18,
  mobileMenuGap: 8,
  mobileMenuShadow: "0 24px 60px rgba(15,23,42,0.35)",
  mobileMenuAnchor: "stretch",
  mobileMenuTextAlign: "left",
  mobileMenuLinkFontSize: 14,
  mobileMenuLinkFontWeight: "medium",
  mobileMenuLinkPaddingY: 11,
  mobileMenuDivider: "yes",
  mobileMenuLinkJustify: "start",
  mobileMenuDirection: "column",
  mobileMenuCtaPlacement: "bottom",
  mobileMenuAnimation: "slide",
  mobileMenuX: -1,
  mobileMenuY: -1,
  hamburgerColor: "#ffffff",
  hamburgerOpenColor: "#ffffff",
  hamburgerClosedIcon: "bars",
  hamburgerOpenIcon: "x",
  hamburgerBarWidth: 22,
  hamburgerBarHeight: 2,
  hamburgerGap: 5,
  hamburgerBorderRadius: 999,
  hamburgerButtonSize: 42,
  hamburgerButtonBg: "transparent",
  hamburgerOpenButtonBg: "transparent",
  hamburgerButtonBorderColor: "transparent",
  hamburgerOpenButtonBorderColor: "transparent",
  hamburgerButtonBorderWidth: 0,
  hamburgerButtonRadius: 999,
  hamburgerShadow: "none",
  hamburgerAnchor: "right",
  hamburgerOffsetX: 0,
  hamburgerOffsetY: 0,
  hamburgerX: -1,
  hamburgerY: -1,
  linkOneLabel: "Home",
  linkOneHref: "/",
  linkTwoLabel: "About",
  linkTwoHref: "/about",
  linkThreeLabel: "Services",
  linkThreeHref: "/services",
  linkFourLabel: "",
  linkFourHref: "",
  linkFiveLabel: "",
  linkFiveHref: "",
  linkSixLabel: "",
  linkSixHref: "",
  linkSevenLabel: "",
  linkSevenHref: "",
  linkEightLabel: "",
  linkEightHref: "",
  linkNineLabel: "",
  linkNineHref: "",
  linkTenLabel: "",
  linkTenHref: "",
  ctaShow: "yes",
  ctaLabel: "Get started",
  ctaHref: "#",
  ctaBg: "#3b82f6",
  ctaColor: "#ffffff",
  ctaBorderRadius: 99,
  ctaPaddingX: 18,
  ctaPaddingY: 9,
  ctaFontSize: 14,
  ctaFontWeight: "semibold",
  linkActiveColor: "#ffffff",
};

const FONT_WEIGHT: Record<string, number> = {
  normal: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
};

function merge(raw: Partial<NavbarProps>): NavbarProps {
  return { ...NAVBAR_DEFAULTS, ...raw } as NavbarProps;
}

export function NavbarSection(rawProps: NavbarProps) {
  const [open, setOpen] = useState(false);
  const [interaction, setInteraction] = useState<NavbarInteraction>(null);
  const [editingLinkIndex, setEditingLinkIndex] = useState<number | null>(null);
  const [editingCta, setEditingCta] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const editorRef = useRef<HTMLInputElement>(null);
  const ctaEditorRef = useRef<HTMLInputElement>(null);
  const [containerWidth, setContainerWidth] = useState(390);
  const p = merge(rawProps);
  const isAutoViewport = p.viewport === undefined;
  const isMobileViewport = p.viewport === "mobile";
  const isEditorPreview = Boolean(p.editor) && p.viewport !== undefined;
  const editor = p.editor;
  const selectedSubTarget = editor?.selectedSubTarget ?? null;
  const selectedLinkIndex =
    selectedSubTarget?.kind === "link"
      ? selectedSubTarget.index ?? null
      : null;
  const menuOpen =
    open ||
    (isEditorPreview &&
      (selectedSubTarget?.kind === "menu" ||
        selectedSubTarget?.kind === "link" ||
        selectedSubTarget?.kind === "cta"));
  const links = useMemo(() => readLinks(p), [p]);
  const showMenuDividers = p.mobileMenuDivider === "yes";
  const menuDirection =
    p.mobileMenuDirection === "column-reverse" ? "column-reverse" : "column";

  useEffect(() => {
    const node = headerRef.current;
    if (!node) return;
    const update = () => setContainerWidth(node.clientWidth || 390);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (editingLinkIndex !== null) {
      editorRef.current?.focus();
      editorRef.current?.select();
    }
  }, [editingLinkIndex]);

  useEffect(() => {
    if (editingCta) {
      ctaEditorRef.current?.focus();
      ctaEditorRef.current?.select();
    }
  }, [editingCta]);

  const [pathname, setPathname] = useState(() =>
    typeof window !== "undefined" ? window.location.pathname : "",
  );
  useEffect(() => {
    function onPopState() {
      setPathname(window.location.pathname);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const menuWidthAuto = Math.max(220, containerWidth - Number(p.paddingX) * 2);
  const resolvedMenuWidth =
    Number(p.mobileMenuWidth) > 0 ? Number(p.mobileMenuWidth) : menuWidthAuto;
  const resolvedHamburgerX =
    Number(p.hamburgerX) >= 0
      ? Number(p.hamburgerX)
      : p.hamburgerAnchor === "left"
      ? Number(p.paddingX) + Number(p.hamburgerOffsetX)
      : containerWidth -
        Number(p.paddingX) -
        Number(p.hamburgerButtonSize) -
        Number(p.hamburgerOffsetX);
  const resolvedHamburgerY =
    Number(p.hamburgerY) >= 0
      ? Number(p.hamburgerY)
      : Math.max(
          0,
          (Number(p.height) - Number(p.hamburgerButtonSize)) / 2 +
            Number(p.hamburgerOffsetY),
        );

  const resolvedMenuX =
    Number(p.mobileMenuX) >= 0
      ? Number(p.mobileMenuX)
      : p.mobileMenuAnchor === "left"
      ? Number(p.paddingX) + Number(p.mobileMenuOffsetX)
      : p.mobileMenuAnchor === "center"
      ? (containerWidth - resolvedMenuWidth) / 2 + Number(p.mobileMenuOffsetX)
      : p.mobileMenuAnchor === "right"
      ? containerWidth -
        Number(p.paddingX) -
        resolvedMenuWidth -
        Number(p.mobileMenuOffsetX)
      : Number(p.paddingX) + Number(p.mobileMenuOffsetX);

  const resolvedMenuY =
    Number(p.mobileMenuY) >= 0
      ? Number(p.mobileMenuY)
      : Number(p.height) + Number(p.mobileMenuOffsetY);

  useEffect(() => {
    if (!interaction || !editor) return;
    const activeInteraction = interaction;
    const activeEditor = editor;

    function onPointerMove(event: PointerEvent) {
      const dx =
        (event.clientX -
          ("startClientX" in activeInteraction
            ? activeInteraction.startClientX
            : 0)) /
        activeEditor.zoom;
      const dy =
        (event.clientY -
          ("startClientY" in activeInteraction
            ? activeInteraction.startClientY
            : 0)) /
        activeEditor.zoom;

      if (activeInteraction.kind === "hamburger") {
        activeEditor.onPropsChange(
          {
            hamburgerX: Math.round(
              clamp(
                activeInteraction.startX + dx,
                0,
                Math.max(0, containerWidth - Number(p.hamburgerButtonSize)),
              ),
            ),
            hamburgerY: Math.round(
              clamp(
                activeInteraction.startY + dy,
                0,
                Math.max(0, Number(p.height) - Number(p.hamburgerButtonSize)),
              ),
            ),
          },
          { skipHistory: true },
        );
        return;
      }

      if (activeInteraction.kind === "menu") {
        activeEditor.onPropsChange(
          {
            mobileMenuX: Math.round(
              clamp(
                activeInteraction.startX + dx,
                0,
                Math.max(0, containerWidth - resolvedMenuWidth),
              ),
            ),
            mobileMenuY: Math.round(Math.max(0, activeInteraction.startY + dy)),
          },
          { skipHistory: true },
        );
        return;
      }

      if (activeInteraction.kind === "menu-width") {
        activeEditor.onPropsChange(
          {
            mobileMenuWidth: Math.round(
              clamp(
                activeInteraction.startWidth + dx,
                160,
                Math.max(160, containerWidth),
              ),
            ),
          },
          { skipHistory: true },
        );
        return;
      }

      if (activeInteraction.kind === "link") {
        const rowHeight =
          Number(p.mobileMenuLinkFontSize) +
          Number(p.mobileMenuLinkPaddingY) * 2 +
          Number(p.mobileMenuGap) +
          (showMenuDividers ? 1 : 0);
        const targetIndex = clamp(
          activeInteraction.startIndex +
            Math.round(
              (event.clientY - activeInteraction.startClientY) /
                activeEditor.zoom /
                Math.max(rowHeight, 1),
            ),
          0,
          activeInteraction.links.length - 1,
        );

        if (targetIndex !== activeInteraction.startIndex) {
          activeEditor.onPropsChange(
            getLinkFieldUpdates(
              moveItem(
                activeInteraction.links,
                activeInteraction.startIndex,
                targetIndex,
              ),
            ),
            { skipHistory: true },
          );
        }
      }
    }

    function onPointerUp() {
      activeEditor.onInteractionCommit();
      setInteraction(null);
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [
    containerWidth,
    editor,
    interaction,
    p.hamburgerButtonSize,
    p.height,
    p.mobileMenuGap,
    p.mobileMenuLinkFontSize,
    p.mobileMenuLinkPaddingY,
    resolvedMenuWidth,
    showMenuDividers,
  ]);

  useEffect(() => {
    if (!open || isEditorPreview) return;
    function handleOutsideClick(event: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open, isEditorPreview]);

  useEffect(() => {
    if (isEditorPreview) return;
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open, isEditorPreview]);

  useEffect(() => {
    if (!open || isEditorPreview) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isEditorPreview]);

  function beginEditorInteraction(
    event: React.PointerEvent,
    next: Exclude<NavbarInteraction, null>,
    target?: { kind: string; index?: number } | null,
  ) {
    if (!editor?.enabled || !editor.isSelectTool) return false;
    event.preventDefault();
    event.stopPropagation();
    editor.onSelect();
    editor.onSubTargetSelect(target ?? null);
    editor.onInteractionStart();
    setInteraction(next);
    return true;
  }

  function selectSubTarget(target: { kind: string; index?: number } | null) {
    editor?.onSelect();
    editor?.onSubTargetSelect(target);
  }

  function updateLinkLabel(index: number, label: string) {
    const next = [...links];
    next[index] = { ...next[index], label };
    editor?.onPropsChange(getLinkFieldUpdates(next));
  }

  function addLink() {
    if (!editor || links.length >= LINK_KEYS.length) return;
    editor.onInteractionStart();
    editor.onPropsChange(
      getLinkFieldUpdates([...links, { label: `Link ${links.length + 1}`, href: "#" }]),
    );
    editor.onInteractionCommit();
    selectSubTarget({ kind: "link", index: links.length });
    setEditingLinkIndex(links.length);
  }

  function deleteLink(index: number) {
    if (!editor) return;
    editor.onInteractionStart();
    editor.onPropsChange(getLinkFieldUpdates(links.filter((_, current) => current !== index)));
    editor.onInteractionCommit();
    selectSubTarget({ kind: "menu" });
    setEditingLinkIndex(null);
  }

  function moveLink(index: number, direction: -1 | 1) {
    if (!editor) return;
    const targetIndex = clamp(index + direction, 0, links.length - 1);
    if (targetIndex === index) return;
    editor.onInteractionStart();
    editor.onPropsChange(
      getLinkFieldUpdates(moveItem(links, index, targetIndex)),
    );
    editor.onInteractionCommit();
    selectSubTarget({ kind: "link", index: targetIndex });
    setEditingLinkIndex((current) => (current === index ? targetIndex : current));
  }

  function updateCtaLabel(label: string) {
    editor?.onPropsChange({ ctaLabel: label });
  }

  const ctaStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: p.ctaBg,
    color: p.ctaColor,
    borderRadius: Number(p.ctaBorderRadius),
    padding: `${Number(p.ctaPaddingY)}px ${Number(p.ctaPaddingX)}px`,
    fontSize: Number(p.ctaFontSize),
    fontWeight: FONT_WEIGHT[p.ctaFontWeight] ?? 600,
    textDecoration: "none",
    whiteSpace: "nowrap",
    alignSelf:
      p.mobileMenuLinkJustify === "center"
        ? "center"
        : p.mobileMenuLinkJustify === "end"
        ? "flex-end"
        : "stretch",
  };

  const barStyle: CSSProperties = {
    position: p.sticky === "yes" ? "sticky" : "relative",
    top: p.sticky === "yes" ? 0 : undefined,
    zIndex: p.sticky === "yes" ? 50 : undefined,
    backgroundColor: p.bgColor,
    borderBottom: p.borderBottom === "yes" ? `1px solid ${p.borderColor}` : "none",
    minHeight: Number(p.height),
    overflow: "visible",
  };

  const controlOutline =
    isEditorPreview && editor?.selected && editor.isSelectTool
      ? "1px dashed rgba(77,141,255,0.75)"
      : "1px solid transparent";
  const activeHamburgerIcon = menuOpen
    ? p.hamburgerOpenIcon
    : p.hamburgerClosedIcon;
  const activeHamburgerColor = menuOpen
    ? p.hamburgerOpenColor
    : p.hamburgerColor;

  return (
    <header ref={headerRef} style={barStyle}>
      <style>{`
        @keyframes cms-navbar-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes cms-navbar-slide {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes cms-navbar-scale {
          from { opacity: 0; transform: scale(0.96); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes cms-icon-swap {
          from { opacity: 0; transform: scale(0.55) rotate(-25deg); }
          to   { opacity: 1; transform: scale(1)    rotate(0deg);   }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-cms-navbar-menu],
          [data-cms-navbar-icon] {
            animation: none !important;
            transition: none !important;
          }
        }
      `}</style>

      <div
        className={isAutoViewport ? "flex md:hidden" : undefined}
        style={{
          position: "absolute",
          left: resolvedHamburgerX,
          top: resolvedHamburgerY,
          ...(isAutoViewport ? {} : { display: isMobileViewport ? "flex" : "none" }),
          alignItems: "center",
          zIndex: 10001,
          border: controlOutline,
          borderRadius: Math.max(12, Number(p.hamburgerButtonRadius)),
        }}
        onPointerDown={(event) => {
          void beginEditorInteraction(event, {
            kind: "hamburger",
            startClientX: event.clientX,
            startClientY: event.clientY,
            startX: resolvedHamburgerX,
            startY: resolvedHamburgerY,
          }, { kind: "hamburger" });
        }}
      >
        <button
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          data-cms-navbar-toggle="true"
          style={{
            width: Number(p.hamburgerButtonSize),
            height: Number(p.hamburgerButtonSize),
            justifyContent: "center",
            background: menuOpen ? p.hamburgerOpenButtonBg : p.hamburgerButtonBg,
            border: `${Number(p.hamburgerButtonBorderWidth)}px solid ${menuOpen ? p.hamburgerOpenButtonBorderColor : p.hamburgerButtonBorderColor}`,
            borderRadius: Number(p.hamburgerButtonRadius),
            boxShadow: p.hamburgerShadow,
            cursor: editor?.isSelectTool ? "move" : "pointer",
            padding: 0,
            display: "flex",
            alignItems: "center",
            position: "relative",
            transition:
              "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease, transform 160ms ease",
          }}
          onClick={(event) => {
            if (isEditorPreview) {
              event.preventDefault();
              event.stopPropagation();
              selectSubTarget({ kind: "hamburger" });
            }
            setOpen(!menuOpen);
          }}
        >
          <span
            key={`${activeHamburgerIcon}-${activeHamburgerColor}`}
            data-cms-navbar-icon="true"
            style={{
              display: "flex",
              alignItems: "center",
              animation: "cms-icon-swap 180ms ease-out",
            }}
          >
            {renderIconGlyph({
              icon: activeHamburgerIcon,
              color: activeHamburgerColor,
              barWidth: Number(p.hamburgerBarWidth),
              barHeight: Number(p.hamburgerBarHeight),
              gap: Number(p.hamburgerGap),
              radius: Number(p.hamburgerBorderRadius),
            })}
          </span>
        </button>
      </div>

      {menuOpen && (
        <div
          className={isAutoViewport ? "md:hidden" : undefined}
          data-cms-navbar-menu="true"
          style={{
            position: "absolute",
            left: resolvedMenuX,
            top: resolvedMenuY,
            width: resolvedMenuWidth,
            backgroundColor: p.mobileMenuBg,
            border: `${Number(p.mobileMenuBorderWidth)}px solid ${p.mobileMenuBorderColor}`,
            borderRadius: Number(p.mobileMenuBorderRadius),
            padding: `${Number(p.mobileMenuPaddingY)}px ${Number(p.mobileMenuPaddingX)}px`,
            boxShadow: p.mobileMenuShadow,
            zIndex: 10000,
            display: isAutoViewport ? undefined : isMobileViewport ? "block" : "none",
            outline:
              isEditorPreview && editor?.selected && editor.isSelectTool
                ? "1px dashed rgba(77,141,255,0.8)"
                : undefined,
            ...getMenuAnimation(p.mobileMenuAnimation),
          }}
          onPointerDown={(event) => {
            if (event.target !== event.currentTarget) return;
            void beginEditorInteraction(event, {
              kind: "menu",
              startClientX: event.clientX,
              startClientY: event.clientY,
              startX: resolvedMenuX,
              startY: resolvedMenuY,
            }, { kind: "menu" });
          }}
          onClick={(event) => {
            if (isEditorPreview) {
              event.preventDefault();
              event.stopPropagation();
              selectSubTarget({ kind: "menu" });
            } else {
              event.stopPropagation();
            }
          }}
        >
          {isEditorPreview && editor?.selected && editor.isSelectTool && (
            <>
              <div
                data-menu-drag-handle="true"
                style={{
                  position: "absolute",
                  top: -24,
                  left: 0,
                  borderRadius: 999,
                  background: "#4d8dff",
                  color: "#fff",
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: "0.12em",
                  padding: "4px 8px",
                  textTransform: "uppercase",
                  cursor: "move",
                }}
                onPointerDown={(event) => {
                  void beginEditorInteraction(event, {
                    kind: "menu",
                    startClientX: event.clientX,
                    startClientY: event.clientY,
                    startX: resolvedMenuX,
                    startY: resolvedMenuY,
                  }, { kind: "menu" });
                }}
              >
                Menu
              </div>
              <div
                style={{
                  position: "absolute",
                  right: -6,
                  top: "50%",
                  width: 12,
                  height: 44,
                  borderRadius: 999,
                  background: "#ffffff",
                  border: "2px solid #4d8dff",
                  transform: "translateY(-50%)",
                  cursor: "ew-resize",
                }}
                onPointerDown={(event) => {
                  void beginEditorInteraction(event, {
                    kind: "menu-width",
                    startClientX: event.clientX,
                    startWidth: resolvedMenuWidth,
                  }, { kind: "menu" });
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: -58,
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  justifyContent: "center",
                }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  selectSubTarget({ kind: "menu" });
                }}
              >
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    selectSubTarget({ kind: "menu" });
                    addLink();
                  }}
                  style={{
                    border: "1px solid rgba(77,141,255,0.45)",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: 999,
                    padding: "6px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: links.length >= LINK_KEYS.length ? "not-allowed" : "pointer",
                    opacity: links.length >= LINK_KEYS.length ? 0.5 : 1,
                  }}
                >
                  + Link
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    selectSubTarget({ kind: "menu" });
                    editor.onInteractionStart();
                    editor.onPropsChange({
                      mobileMenuLinkFontSize: clamp(
                        Number(p.mobileMenuLinkFontSize) - 1,
                        10,
                        32,
                      ),
                    });
                    editor.onInteractionCommit();
                  }}
                  style={{
                    border: "1px solid rgba(77,141,255,0.45)",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: 999,
                    width: 32,
                    height: 32,
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    selectSubTarget({ kind: "menu" });
                    editor.onInteractionStart();
                    editor.onPropsChange({
                      mobileMenuLinkFontSize: clamp(
                        Number(p.mobileMenuLinkFontSize) + 1,
                        10,
                        32,
                      ),
                    });
                    editor.onInteractionCommit();
                  }}
                  style={{
                    border: "1px solid rgba(77,141,255,0.45)",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: 999,
                    width: 32,
                    height: 32,
                    fontSize: 16,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  A+
                </button>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    border: "1px solid rgba(77,141,255,0.45)",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: 999,
                    padding: "5px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                  }}
                >
                  Color
                  <input
                    type="color"
                    value={p.mobileMenuTextColor}
                    onChange={(event) => {
                      selectSubTarget({ kind: "menu" });
                      editor.onPropsChange({ mobileMenuTextColor: event.target.value });
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      cursor: "pointer",
                    }}
                  />
                </label>
                <select
                  value={p.mobileMenuAnimation}
                  onChange={(event) => {
                    selectSubTarget({ kind: "menu" });
                    editor.onInteractionStart();
                    editor.onPropsChange({ mobileMenuAnimation: event.target.value });
                    editor.onInteractionCommit();
                  }}
                  style={{
                    border: "1px solid rgba(77,141,255,0.45)",
                    background: "#ffffff",
                    color: "#0f172a",
                    borderRadius: 999,
                    padding: "6px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <option value="slide">Slide</option>
                  <option value="fade">Fade</option>
                  <option value="scale">Scale</option>
                  <option value="none">None</option>
                </select>
              </div>
            </>
          )}

          <div
            style={{
              display: "flex",
              flexDirection: menuDirection,
              gap: Number(p.mobileMenuGap),
            }}
          >
            {p.mobileMenuCtaPlacement === "top" && p.ctaShow === "yes" && p.ctaLabel && (
              editingCta && selectedSubTarget?.kind === "cta" ? (
                <input
                  ref={ctaEditorRef}
                  value={p.ctaLabel}
                  onBlur={() => setEditingCta(false)}
                  onChange={(event) => updateCtaLabel(event.target.value)}
                  onClick={(event) => event.stopPropagation()}
                  onFocus={() => selectSubTarget({ kind: "cta" })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "Escape") {
                      setEditingCta(false);
                    }
                  }}
                  style={{
                    ...ctaStyle,
                    border: "1px solid rgba(255,255,255,0.28)",
                    outline: "none",
                  }}
                />
              ) : (
                <a
                  href={p.ctaHref || "#"}
                  style={{
                    ...ctaStyle,
                    outline:
                      isEditorPreview && editor?.selected
                        ? "1px dashed rgba(77,141,255,0.5)"
                        : undefined,
                  }}
                  onClick={(event) => {
                    if (isEditorPreview) {
                      event.preventDefault();
                      event.stopPropagation();
                      selectSubTarget({ kind: "cta" });
                      setEditingCta(true);
                    } else {
                      setOpen(false);
                    }
                  }}
                >
                  {p.ctaLabel}
                </a>
              )
            )}

            {links.map((link, index) => {
              const justifyContent =
                p.mobileMenuLinkJustify === "center"
                  ? "center"
                  : p.mobileMenuLinkJustify === "end"
                  ? "flex-end"
                  : "flex-start";
              const isActive =
                !isEditorPreview &&
                Boolean(link.href) &&
                link.href !== "#" &&
                pathname === link.href;
              const linkColor = isActive ? p.linkActiveColor : p.mobileMenuTextColor;
              const linkStyle: CSSProperties = {
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: `${Number(p.mobileMenuLinkPaddingY)}px 0`,
                borderBottom:
                  showMenuDividers && index < links.length - 1
                    ? `1px solid ${p.mobileMenuBorderColor}`
                    : "none",
                color: linkColor,
                textDecoration: "none",
                fontSize: Number(p.mobileMenuLinkFontSize),
                fontWeight: FONT_WEIGHT[p.mobileMenuLinkFontWeight] ?? 500,
                textAlign:
                  p.mobileMenuTextAlign === "center"
                    ? "center"
                    : p.mobileMenuTextAlign === "right"
                    ? "right"
                    : "left",
                cursor:
                  isEditorPreview && editor?.isSelectTool ? "ns-resize" : "pointer",
                outline:
                  isEditorPreview && editor?.selected
                    ? "1px dashed rgba(77,141,255,0.35)"
                    : undefined,
                gap: 8,
              };

              if (
                editingLinkIndex === index &&
                selectedSubTarget?.kind === "link" &&
                selectedSubTarget.index === index
              ) {
                return (
                  <div key={`edit-${index}`} style={linkStyle}>
                    {isEditorPreview && editor?.selected && editor.isSelectTool && (
                      <button
                        type="button"
                        onPointerDown={(event) => {
                          void beginEditorInteraction(event, {
                            kind: "link",
                            startClientY: event.clientY,
                            startIndex: index,
                            links,
                          }, { kind: "link", index });
                        }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          border: "1px solid rgba(77,141,255,0.45)",
                          background: "rgba(255,255,255,0.08)",
                          color: p.mobileMenuTextColor,
                          fontSize: 12,
                          cursor: "ns-resize",
                          flex: "0 0 auto",
                        }}
                      >
                        ::
                      </button>
                    )}
                    <input
                      ref={editorRef}
                      value={link.label}
                      onBlur={() => setEditingLinkIndex(null)}
                      onChange={(event) => updateLinkLabel(index, event.target.value)}
                      onClick={(event) => event.stopPropagation()}
                      onFocus={() => selectSubTarget({ kind: "link", index })}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === "Escape") {
                          setEditingLinkIndex(null);
                        }
                      }}
                      style={{
                        flex: 1,
                        textAlign:
                          p.mobileMenuTextAlign === "center"
                            ? "center"
                            : p.mobileMenuTextAlign === "right"
                            ? "right"
                            : "left",
                        color: linkColor,
                        fontSize: Number(p.mobileMenuLinkFontSize),
                        fontWeight: FONT_WEIGHT[p.mobileMenuLinkFontWeight] ?? 500,
                        background: "transparent",
                        border: "1px solid rgba(255,255,255,0.28)",
                        borderRadius: 12,
                        padding: "8px 10px",
                        outline: "none",
                      }}
                    />
                    {isEditorPreview && editor?.selected && (
                      <>
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            moveLink(index, -1);
                          }}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 999,
                            border: "1px solid rgba(77,141,255,0.45)",
                            background: "rgba(255,255,255,0.08)",
                            color: p.mobileMenuTextColor,
                            fontSize: 11,
                            cursor: index === 0 ? "not-allowed" : "pointer",
                            flex: "0 0 auto",
                            opacity: index === 0 ? 0.4 : 1,
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={index === links.length - 1}
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            moveLink(index, 1);
                          }}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 999,
                            border: "1px solid rgba(77,141,255,0.45)",
                            background: "rgba(255,255,255,0.08)",
                            color: p.mobileMenuTextColor,
                            fontSize: 11,
                            cursor:
                              index === links.length - 1 ? "not-allowed" : "pointer",
                            flex: "0 0 auto",
                            opacity: index === links.length - 1 ? 0.4 : 1,
                          }}
                        >
                          ↓
                        </button>
                      </>
                    )}
                    {isEditorPreview && editor?.selected && (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          selectSubTarget({ kind: "link", index });
                          deleteLink(index);
                        }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          border: "1px solid rgba(248,113,113,0.55)",
                          background: "rgba(127,29,29,0.18)",
                          color: "#fecaca",
                          fontSize: 14,
                          cursor: "pointer",
                          flex: "0 0 auto",
                        }}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              }

              return (
                <a
                  key={`${link.label}-${index}`}
                  data-navbar-link="true"
                  href={link.href || "#"}
                  style={linkStyle}
                  onClick={(event) => {
                    if (isEditorPreview) {
                      event.preventDefault();
                      event.stopPropagation();
                      selectSubTarget({ kind: "link", index });
                      setEditingLinkIndex(index);
                    } else {
                      setOpen(false);
                    }
                  }}
                >
                  {isEditorPreview && editor?.selected && editor.isSelectTool && (
                    <button
                      type="button"
                      onPointerDown={(event) => {
                        void beginEditorInteraction(event, {
                          kind: "link",
                          startClientY: event.clientY,
                          startIndex: index,
                          links,
                        }, { kind: "link", index });
                      }}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 999,
                        border: "1px solid rgba(77,141,255,0.45)",
                        background: selectedLinkIndex === index
                          ? "rgba(77,141,255,0.18)"
                          : "rgba(255,255,255,0.08)",
                        color: p.mobileMenuTextColor,
                        fontSize: 12,
                        cursor: "ns-resize",
                        flex: "0 0 auto",
                      }}
                    >
                      ::
                    </button>
                  )}
                  <span style={{ flex: 1, justifyContent, display: "flex" }}>
                    {link.label}
                  </span>
                  {isEditorPreview && editor?.selected && (
                    <>
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          moveLink(index, -1);
                        }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          border: "1px solid rgba(77,141,255,0.45)",
                          background: "rgba(255,255,255,0.08)",
                          color: p.mobileMenuTextColor,
                          fontSize: 11,
                          cursor: index === 0 ? "not-allowed" : "pointer",
                          flex: "0 0 auto",
                          opacity: index === 0 ? 0.4 : 1,
                        }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={index === links.length - 1}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          moveLink(index, 1);
                        }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          border: "1px solid rgba(77,141,255,0.45)",
                          background: "rgba(255,255,255,0.08)",
                          color: p.mobileMenuTextColor,
                          fontSize: 11,
                          cursor:
                            index === links.length - 1 ? "not-allowed" : "pointer",
                          flex: "0 0 auto",
                          opacity: index === links.length - 1 ? 0.4 : 1,
                        }}
                      >
                        ↓
                      </button>
                    </>
                  )}
                  {isEditorPreview && editor?.selected && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        selectSubTarget({ kind: "link", index });
                        deleteLink(index);
                      }}
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 999,
                        border: "1px solid rgba(248,113,113,0.55)",
                        background: "rgba(127,29,29,0.18)",
                        color: "#fecaca",
                        fontSize: 14,
                        cursor: "pointer",
                        flex: "0 0 auto",
                      }}
                    >
                      ×
                    </button>
                  )}
                </a>
              );
            })}

            {p.mobileMenuCtaPlacement !== "top" && p.ctaShow === "yes" && p.ctaLabel && (
              editingCta && selectedSubTarget?.kind === "cta" ? (
                <input
                  ref={ctaEditorRef}
                  value={p.ctaLabel}
                  onBlur={() => setEditingCta(false)}
                  onChange={(event) => updateCtaLabel(event.target.value)}
                  onClick={(event) => event.stopPropagation()}
                  onFocus={() => selectSubTarget({ kind: "cta" })}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === "Escape") {
                      setEditingCta(false);
                    }
                  }}
                  style={{
                    ...ctaStyle,
                    border: "1px solid rgba(255,255,255,0.28)",
                    outline: "none",
                  }}
                />
              ) : (
                <a
                  href={p.ctaHref || "#"}
                  style={{
                    ...ctaStyle,
                    outline:
                      isEditorPreview && editor?.selected
                        ? "1px dashed rgba(77,141,255,0.5)"
                        : undefined,
                  }}
                  onClick={(event) => {
                    if (isEditorPreview) {
                      event.preventDefault();
                      event.stopPropagation();
                      selectSubTarget({ kind: "cta" });
                      setEditingCta(true);
                    } else {
                      setOpen(false);
                    }
                  }}
                >
                  {p.ctaLabel}
                </a>
              )
            )}
          </div>
        </div>
      )}
    </header>
  );
}
