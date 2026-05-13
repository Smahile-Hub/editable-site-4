"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import {
  DEFAULT_FRAME_HEIGHT,
  DEFAULT_FRAME_WIDTH,
  FRAME_VIEWPORTS,
  FRAME_HEADER_HEIGHT,
  MAX_EDITOR_ZOOM,
  MIN_EDITOR_ZOOM,
  getFrameWidthForViewport,
} from "@/lib/editor/constants";
import type {
  EditorCanvasTool,
  EditorFrameLayout,
  EditorLeftPanelTab,
  EditorWorkspaceDocument,
  FrameViewportPreset,
} from "@/lib/editor/types";
import { isDrawTool } from "@/lib/editor/types";
import { slugToPath } from "@/lib/pages/slug";
import type {
  AnimationEffect,
  ButtonElement,
  CanvasPageSource,
  ElementBlendMode,
  ElementClipShape,
  ElementInteraction,
  FreeElement,
  ImageElement,
  InteractionEasing,
  InteractionTrigger,
  PageDocument,
  PageSectionInstance,
  PageSummary,
  RectangleElement,
  TextElement,
  VectorElement,
} from "@/lib/pages/types";
import { toV3Source } from "@/lib/pages/types";
import {
  createElement,
  createEditableSectionQuickAddElement,
  createHeroSeedElements,
  createNavbarMobileBarElement,
  createSectionInstance,
  createSectionSeedElements,
  createTextElement,
} from "@/lib/pages/source";
import type {
  EditableSectionItemKind,
  HeroSeedConfig,
  HeroSeedPreset,
  NavbarMobileBarItemKind,
} from "@/lib/pages/source";
import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import type { SectionTypeId } from "@/lib/pages/types";
import { CanvasFrame } from "@/components/admin/canvas-frame";
import { InspectorFields } from "@/components/admin/inspector-fields";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { SectionLibraryDialog } from "@/components/admin/section-library-dialog";
import { NavbarSection } from "@/lib/pages/navbar-section";
import { patchViewportOverride, resolveElementFrame } from "@/lib/pages/element-responsive";
import { BLEND_MODE_OPTIONS, CLIP_SHAPE_OPTIONS } from "@/lib/pages/element-visual";

// ─── Types ────────────────────────────────────────────────────────────────────

type AdminAppProps = {
  initialPages: PageSummary[];
  initialWorkspace: EditorWorkspaceDocument;
};

type Notice = { kind: "error" | "success"; message: string } | null;
type ClipboardPayload =
  | { kind: "element"; element: FreeElement }
  | { kind: "section"; section: PageSectionInstance; elements: FreeElement[] };
type PageContentSyncState = "saved" | "saving" | "error";
type ViewportSize = { width: number; height: number };
type SectionSubTarget = { kind: string; index?: number } | null;
type LayerDropPlacement = "above" | "below";
type LayerDragState = { elementId: string } | null;
type LayerDropTarget =
  | { kind: "element"; elementId: string; placement: LayerDropPlacement }
  | { kind: "section"; sectionId: string }
  | { kind: "page" }
  | null;

type InteractionState =
  | null
  | {
      type: "pan";
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startCameraX: number;
      startCameraY: number;
    }
  | {
      type: "drag-frame";
      frameId: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startFrameX: number;
      startFrameY: number;
      zoom: number;
    };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pageToSummary(page: PageDocument): PageSummary {
  return {
    id: page.id, title: page.title, slug: page.slug,
    status: page.status, createdAt: page.createdAt, updatedAt: page.updatedAt,
  };
}

function sortPages(pages: PageSummary[]) {
  return [...pages].sort((l, r) => {
    if (l.slug === "home") return -1;
    if (r.slug === "home") return 1;
    return r.updatedAt.localeCompare(l.updatedAt);
  });
}

function upsertPage(pages: PageSummary[], page: PageSummary) {
  const next = pages.filter((p) => p.id !== page.id);
  next.push(page);
  return sortPages(next);
}

function clampZoom(v: number) {
  return Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, v));
}

function formatDate(v: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(new Date(v));
}

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

const NAVBAR_LINK_SLOTS = [
  { labelKey: "linkOneLabel", hrefKey: "linkOneHref" },
  { labelKey: "linkTwoLabel", hrefKey: "linkTwoHref" },
  { labelKey: "linkThreeLabel", hrefKey: "linkThreeHref" },
  { labelKey: "linkFourLabel", hrefKey: "linkFourHref" },
  { labelKey: "linkFiveLabel", hrefKey: "linkFiveHref" },
  { labelKey: "linkSixLabel", hrefKey: "linkSixHref" },
  { labelKey: "linkSevenLabel", hrefKey: "linkSevenHref" },
  { labelKey: "linkEightLabel", hrefKey: "linkEightHref" },
  { labelKey: "linkNineLabel", hrefKey: "linkNineHref" },
  { labelKey: "linkTenLabel", hrefKey: "linkTenHref" },
] as const;

const WEIGHT_OPTIONS = [
  { label: "Normal", value: "normal" },
  { label: "Medium", value: "medium" },
  { label: "Semibold", value: "semibold" },
  { label: "Bold", value: "bold" },
];

const HERO_PRESETS: Array<{ id: HeroSeedPreset; label: string }> = [
  { id: "split", label: "Split" },
  { id: "centered", label: "Centered" },
  { id: "background", label: "Photo" },
  { id: "product", label: "Product" },
  { id: "editorial", label: "Editorial" },
];

function readStringProp(props: Record<string, unknown>, key: string) {
  const value = props[key];
  return typeof value === "string" ? value.trim() : "";
}

function buildHeroSeedConfig(props: Record<string, unknown>): HeroSeedConfig {
  return {
    eyebrow: readStringProp(props, "eyebrow") || "New release",
    heading:
      readStringProp(props, "heading") ||
      "Build a hero section that feels composed, not boxed in.",
    body:
      readStringProp(props, "body") ||
      "Use real editable layers for text, actions, images, and shapes, then refine each viewport intentionally.",
    primaryLabel: readStringProp(props, "primaryLabel") || "Get started",
    primaryHref: readStringProp(props, "primaryHref") || "#",
    secondaryLabel: readStringProp(props, "secondaryLabel") || "See examples",
    secondaryHref: readStringProp(props, "secondaryHref") || "#",
    imageUrl: readStringProp(props, "imageUrl"),
    imageAlt: readStringProp(props, "imageAlt") || "Hero image",
  };
}

function buildHeroPresetShellProps(
  preset: HeroSeedPreset,
  props: Record<string, unknown>,
): Record<string, unknown> {
  const existingImage = readStringProp(props, "bgImageUrl") || readStringProp(props, "imageUrl");

  if (preset === "background") {
    return {
      bgType: "image",
      bgColor: "#020617",
      bgImageUrl:
        existingImage ||
        "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1800&q=80",
      bgImageFit: "cover",
      bgImagePosition: "center",
      overlayColor: "#020617",
      overlayOpacity: 0.34,
      minHeight: 640,
      tabletMinHeight: 560,
      mobileMinHeight: 560,
    };
  }

  if (preset === "centered") {
    return {
      bgType: "gradient",
      bgGradient: "linear-gradient(135deg,#111827 0%,#172554 48%,#064e3b 100%)",
      overlayOpacity: 0,
      minHeight: 620,
      tabletMinHeight: 560,
      mobileMinHeight: 620,
    };
  }

  if (preset === "product") {
    return {
      bgType: "gradient",
      bgGradient: "linear-gradient(135deg,#020617 0%,#111827 46%,#1e3a8a 100%)",
      overlayOpacity: 0,
      minHeight: 650,
      tabletMinHeight: 560,
      mobileMinHeight: 740,
    };
  }

  if (preset === "editorial") {
    return {
      bgType: "solid",
      bgColor: "#111827",
      overlayOpacity: 0,
      minHeight: 660,
      tabletMinHeight: 560,
      mobileMinHeight: 700,
    };
  }

  return {
    bgType: "gradient",
    bgGradient: "linear-gradient(135deg,#020617 0%,#0f172a 50%,#1e3a5f 100%)",
    overlayOpacity: 0,
    minHeight: 600,
    tabletMinHeight: 560,
    mobileMinHeight: 720,
  };
}

function hasSectionScopedElements(sectionId: string, elements: FreeElement[]) {
  return elements.some((el) => el.sectionId === sectionId);
}

function hasDesktopScopedElements(sectionId: string, elements: FreeElement[]) {
  return elements.some(
    (el) => el.sectionId === sectionId && el.desktop?.visible !== false,
  );
}

function ensureSectionSeedElements(
  source: CanvasPageSource,
  frameWidth: number,
): { changed: boolean; source: CanvasPageSource } {
  let changed = false;
  let maxZIndex = source.elements.reduce((max, el) => Math.max(max, el.zIndex), 0);
  let nextElements = source.elements;

  for (const section of source.sections) {
    const needsSeeds = section.type === "navbar"
      ? !hasDesktopScopedElements(section.id, nextElements)
      : !hasSectionScopedElements(section.id, nextElements);

    if (needsSeeds) {
      const seeds = createSectionSeedElements(section, frameWidth).map((element, index) => ({
        ...element,
        zIndex: maxZIndex + index + 1,
      }));

      if (seeds.length === 0) continue;
      maxZIndex += seeds.length;
      nextElements = [...nextElements, ...seeds];
      changed = true;
    }
  }

  return changed ? { changed, source: { ...source, elements: nextElements } } : { changed, source };
}

function createNavbarDesktopLink(
  sectionId: string,
  frameWidth: number,
  elements: FreeElement[],
  label: string,
  href = "#",
): TextElement {
  const linkWidth = 96;
  const linkHeight = 32;
  const linkY = 20;
  const sectionElements = elements.filter((el) => el.sectionId === sectionId);
  const navTextElements = sectionElements.filter(
    (el): el is TextElement =>
      el.type === "text" && el.name !== "Logo" && el.x > frameWidth * 0.18,
  );
  const rightmostLinkEdge = navTextElements.reduce(
    (max, el) => Math.max(max, el.x + el.width),
    Math.round(frameWidth / 2) + 70,
  );
  const ctaElement = sectionElements
    .filter((el): el is ButtonElement => el.type === "button")
    .sort((a, b) => b.x - a.x)[0];
  const maxX = Math.max(
    24,
    Math.round((ctaElement?.x ?? frameWidth - 24) - linkWidth - 20),
  );
  const linkX = Math.min(maxX, Math.round(rightmostLinkEdge + 20));

  return {
    ...createTextElement(linkX, linkY, linkWidth, linkHeight),
    name: label,
    content: label,
    href,
    fontSize: 14,
    fontWeight: "medium",
    color: "#94a3b8",
    textAlign: "center",
    sectionId,
    xPct: linkX / frameWidth,
    widthPct: linkWidth / frameWidth,
    mobile: { visible: false },
  };
}

function createHeroQuickAddElement(
  sectionId: string,
  frameWidth: number,
  kind: "text" | "button" | "image" | "shape",
  count: number,
): FreeElement {
  const offset = count * 18;

  if (kind === "text") {
    const x = 96;
    const y = 120 + offset;
    const width = 420;
    const height = 56;
    return {
      ...createTextElement(x, y, width, height),
      name: `Hero text ${count + 1}`,
      content: "Edit this text",
      fontSize: 32,
      fontWeight: "semibold",
      color: "#ffffff",
      sectionId,
      xPct: x / frameWidth,
      widthPct: width / frameWidth,
      responsive: {
        tablet: { xPct: 0.07, widthPct: 0.7, y: 96 + offset, fontSize: 28 },
        mobile: { xPct: 0.06, widthPct: 0.88, y: 84 + offset, fontSize: 24 },
      },
    };
  }

  if (kind === "button") {
    const x = 96;
    const y = 420 + offset;
    const width = 152;
    const height = 46;
    return {
      ...createElement("button", x, y, width, height),
      name: `Hero button ${count + 1}`,
      label: "Call to action",
      fill: "#3b82f6",
      textColor: "#ffffff",
      borderRadius: 999,
      fontSize: 15,
      fontWeight: "semibold",
      href: "#",
      borderColor: "transparent",
      borderWidth: 0,
      sectionId,
      xPct: x / frameWidth,
      widthPct: width / frameWidth,
      responsive: {
        tablet: { xPct: 0.07, y: 360 + offset },
        mobile: { xPct: 0.06, y: 332 + offset, widthPct: 0.52 },
      },
    } as ButtonElement;
  }

  if (kind === "image") {
    const x = frameWidth - 560;
    const y = 110 + offset;
    const width = 460;
    const height = 320;
    return {
      ...createElement("image", x, y, width, height),
      name: `Hero image ${count + 1}`,
      src: "",
      alt: "",
      objectFit: "cover",
      borderRadius: 24,
      sectionId,
      xPct: x / frameWidth,
      widthPct: width / frameWidth,
      responsive: {
        tablet: { xPct: 0.58, y: 132 + offset, widthPct: 0.35, height: 230 },
        mobile: { xPct: 0.06, y: 430 + offset, widthPct: 0.88, height: 220 },
      },
    } as ImageElement;
  }

  const x = frameWidth - 640;
  const y = 72 + offset;
  const width = 220;
  const height = 220;
  return {
    ...createElement("rectangle", x, y, width, height),
    name: `Hero shape ${count + 1}`,
    fill: "#1d4ed8",
    borderRadius: 36,
    borderWidth: 0,
    borderColor: "transparent",
    opacity: 0.16,
    sectionId,
    xPct: x / frameWidth,
    widthPct: width / frameWidth,
    responsive: {
      tablet: { xPct: 0.68, y: 74 + offset, widthPct: 0.24, height: 180 },
      mobile: { xPct: 0.58, y: 38 + offset, widthPct: 0.3, height: 96, opacity: 0.12 },
    },
  } as RectangleElement;
}

async function readJson<T>(r: Response): Promise<T | null> {
  return r.json().catch(() => null);
}

function getHighestZIndex(ws: EditorWorkspaceDocument) {
  return Object.values(ws.frames).reduce((h, f) => Math.max(h, f.zIndex), 0);
}

function bringFrameToFront(ws: EditorWorkspaceDocument, frameId: string): EditorWorkspaceDocument {
  const frame = ws.frames[frameId];
  if (!frame) return ws;
  const hi = getHighestZIndex(ws);
  if (frame.zIndex >= hi) return ws;
  return { ...ws, frames: { ...ws.frames, [frameId]: { ...frame, zIndex: hi + 1 } } };
}

function createFrameAtViewport(ws: EditorWorkspaceDocument, vp: ViewportSize): EditorFrameLayout {
  const cx = (vp.width / 2 - ws.camera.x) / ws.camera.zoom;
  const cy = (vp.height / 2 - ws.camera.y) / ws.camera.zoom;
  return {
    x: cx - DEFAULT_FRAME_WIDTH / 2 + 80,
    y: cy - DEFAULT_FRAME_HEIGHT / 2 + 80,
    width: DEFAULT_FRAME_WIDTH,
    height: DEFAULT_FRAME_HEIGHT,
    zIndex: getHighestZIndex(ws) + 1,
    viewport: "desktop",
  };
}

function createTidyFrameLayout(index: number) {
  const frameGapX = 240;
  const frameGapY = 220;
  const frameColumns = 3;
  const column = index % frameColumns;
  const row = Math.floor(index / frameColumns);

  return {
    x: 220 + column * (DEFAULT_FRAME_WIDTH + frameGapX),
    y: 160 + row * (DEFAULT_FRAME_HEIGHT + frameGapY),
  };
}

function getWorkspaceBounds(ws: EditorWorkspaceDocument) {
  const frames = Object.values(ws.frames);

  if (!frames.length) return null;

  const left = Math.min(...frames.map((frame) => frame.x));
  const top = Math.min(...frames.map((frame) => frame.y));
  const right = Math.max(
    ...frames.map((frame) => frame.x + getFrameWidthForViewport(frame.viewport ?? "desktop")),
  );
  const bottom = Math.max(
    ...frames.map((frame) => frame.y + frame.height + FRAME_HEADER_HEIGHT),
  );

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

function removeFrameFromWorkspace(ws: EditorWorkspaceDocument, pageId: string): EditorWorkspaceDocument {
  const next = { ...ws.frames };
  delete next[pageId];
  return { ...ws, frames: next, pageOrder: ws.pageOrder.filter((id) => id !== pageId) };
}

function shouldMountFrame(frame: EditorFrameLayout, camera: EditorWorkspaceDocument["camera"], vp: ViewportSize) {
  if (camera.zoom < 0.08) return false;
  const margin = 400;
  const l = camera.x + frame.x * camera.zoom;
  const t = camera.y + frame.y * camera.zoom;
  const w = getFrameWidthForViewport(frame.viewport ?? "desktop") * camera.zoom;
  const h = (frame.height + FRAME_HEADER_HEIGHT) * camera.zoom;
  return l + w >= -margin && t + h >= -margin && l <= vp.width + margin && t <= vp.height + margin;
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return target.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function createCanvasBackground(camera: EditorWorkspaceDocument["camera"]) {
  const base = 24 * camera.zoom;
  const major = 120 * camera.zoom;
  const ox = ((camera.x % major) + major) % major;
  const oy = ((camera.y % major) + major) % major;
  const mx = ((camera.x % base) + base) % base;
  const my = ((camera.y % base) + base) % base;
  return {
    backgroundColor: "#f5f5f2",
    backgroundImage: `
      linear-gradient(rgba(15,23,42,0.045) 1px,transparent 1px),
      linear-gradient(90deg,rgba(15,23,42,0.045) 1px,transparent 1px),
      linear-gradient(rgba(15,23,42,0.09) 1px,transparent 1px),
      linear-gradient(90deg,rgba(15,23,42,0.09) 1px,transparent 1px)
    `,
    backgroundPosition: `${mx}px ${my}px,${mx}px ${my}px,${ox}px ${oy}px,${ox}px ${oy}px`,
    backgroundSize: `${base}px ${base}px,${base}px ${base}px,${major}px ${major}px,${major}px ${major}px`,
  };
}

// ─── Element type label ───────────────────────────────────────────────────────

function elementTypeLabel(type: string) {
  switch (type) {
    case "rectangle": return "Rectangle";
    case "vector": return "Vector";
    case "text": return "Text";
    case "image": return "Image";
    case "button": return "Button";
    default: return type;
  }
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

const ICONS = {
  pages: "M6.75 4h10.5A1.75 1.75 0 0 1 19 5.75v12.5A1.75 1.75 0 0 1 17.25 20H6.75A1.75 1.75 0 0 1 5 18.25V5.75A1.75 1.75 0 0 1 6.75 4ZM8 8.5h8M8 12h8M8 15.5h5",
  layers: "m12 4 7 4-7 4-7-4 7-4Zm7 8-7 4-7-4m14 4-7 4-7-4",
  assets: "M4 5.75A1.75 1.75 0 0 1 5.75 4h12.5A1.75 1.75 0 0 1 20 5.75v12.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25V5.75Zm3.5 9.75 2.5-2.75 2.5 2 3.5-4.25 2.5 4.5M8 9a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 8 9Z",
  cursor: "m5 3 12 8-5 1.5L14 21l-3.5-2-2-6-3.5 1L5 3Z",
  hand: "M9.5 11V5.75a1.75 1.75 0 1 1 3.5 0V9M13 9V4.75a1.75 1.75 0 1 1 3.5 0V11m-10.5.5V8.75a1.75 1.75 0 1 1 3.5 0V15m-1.8 5H14a4 4 0 0 0 3.77-2.66l1.15-3.19A3 3 0 0 0 16.1 10H15",
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  move: "M12 2.75v18.5M2.75 12h18.5M7.5 7.5 12 2.75 16.5 7.5M7.5 16.5 12 21.25 16.5 16.5M7.5 7.5 2.75 12 7.5 16.5M16.5 7.5 21.25 12 16.5 16.5",
  fit: "M4.75 9V4.75H9M15 4.75h4.25V9M19.25 15v4.25H15M9 19.25H4.75V15",
  tidy: "M4.75 4.75h5.5v5.5h-5.5zM13.75 4.75h5.5v5.5h-5.5zM4.75 13.75h5.5v5.5h-5.5zM13.75 13.75h5.5v5.5h-5.5z",
  external: "M13 5h6v6M10 14 19 5M19 13v5.25A1.75 1.75 0 0 1 17.25 20H5.75A1.75 1.75 0 0 1 4 18.25V6.75A1.75 1.75 0 0 1 5.75 5H11",
  trash: "M4.5 6.75h15M9.75 3.75h4.5m-7.5 3 1 11.25A1.75 1.75 0 0 0 9.49 20h5.02a1.75 1.75 0 0 0 1.74-1.5l1-11.25",
  logout: "M15.75 8.25 19.5 12l-3.75 3.75M10.5 12h9M10 4H6.75A1.75 1.75 0 0 0 5 5.75v12.5A1.75 1.75 0 0 0 6.75 20H10",
  rect: "M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6Z",
  vector: "M5 16.5 8.5 5.5l7.25 2.25L19 18.5l-10.25-3L5 16.5Zm3.5-11 7.25 2.25M8.75 15.5l7-7.75",
  text: "M4 6h16M4 12h10M4 18h7M12 6v12",
  image: "M4 5.75A1.75 1.75 0 0 1 5.75 4h12.5A1.75 1.75 0 0 1 20 5.75v12.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25V5.75Zm3.5 9.75 2.5-2.75 2.5 2 3.5-4.25 2.5 4.5M8 9a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 8 9Z",
  button: "M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9Zm5 3h8",
  sections: "M4 6h16M4 10h16M4 14h16M4 18h16",
  chevronUp: "M4.5 15.75 12 8.25l7.5 7.5",
  chevronDown: "M19.5 8.25 12 15.75 4.5 8.25",
  link: "M13.19 8.688a4.5 4.5 0 0 1 1.242 7.244l-4.5 4.5a4.5 4.5 0 0 1-6.364-6.364l1.757-1.757m13.35-.622 1.757-1.757a4.5 4.5 0 0 0-6.364-6.364l-4.5 4.5a4.5 4.5 0 0 0 1.242 7.244",
  x: "M6 18 18 6M6 6l12 12",
  eye: "M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.964-7.178ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  lock: "M7.75 10.75V8a4.25 4.25 0 0 1 8.5 0v2.75M6.75 10.75h10.5A1.75 1.75 0 0 1 19 12.5v5.75A1.75 1.75 0 0 1 17.25 20H6.75A1.75 1.75 0 0 1 5 18.25V12.5A1.75 1.75 0 0 1 6.75 10.75Z",
  unlock: "M8 10.75V8a4.25 4.25 0 0 1 7.46-2.78M6.75 10.75h10.5A1.75 1.75 0 0 1 19 12.5v5.75A1.75 1.75 0 0 1 17.25 20H6.75A1.75 1.75 0 0 1 5 18.25V12.5A1.75 1.75 0 0 1 6.75 10.75Z",
  copy: "M8.75 8.75h8.5A1.75 1.75 0 0 1 19 10.5v6.75A1.75 1.75 0 0 1 17.25 19h-8.5A1.75 1.75 0 0 1 7 17.25V10.5a1.75 1.75 0 0 1 1.75-1.75ZM5 15.25h-.25A1.75 1.75 0 0 1 3 13.5V6.75A1.75 1.75 0 0 1 4.75 5h8.5A1.75 1.75 0 0 1 15 6.75V7",
};

// ─── Color input helper ───────────────────────────────────────────────────────

function ColorRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-400">{label}</span>
      <div className="flex items-center gap-2">
        <input
          className="h-6 w-6 cursor-pointer rounded border border-white/10"
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          className="w-24 rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1 text-xs text-white outline-none focus:border-[#68a1ff]"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </label>
  );
}

function NumberRow({
  label,
  value,
  onChange,
  min = 0,
  max = 9999,
  step = 1,
  unit = "",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-400">{label}</span>
      <div className="flex items-center gap-1">
        <input
          className="w-20 rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1 text-xs text-white outline-none focus:border-[#68a1ff]"
          max={max}
          min={min}
          step={step}
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
    </label>
  );
}

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { label: string; value: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="text-xs text-slate-400">{label}</span>
      <select
        className="rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1 text-xs text-white outline-none focus:border-[#68a1ff]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

function InspectorGroup({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="border-t border-white/10 py-3 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-white">{title}</p>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function FillControl({
  title = "Fill",
  fill,
  opacity = 1,
  imageUrl,
  imageFit,
  imagePosition,
  onChange,
}: {
  title?: string;
  fill: string;
  opacity?: number;
  imageUrl?: string;
  imageFit?: string;
  imagePosition?: string;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const fillMode =
    imageUrl?.trim() ? "image" :
    fill.includes("radial-gradient") ? "radial" :
    fill.includes("linear-gradient") ? "linear" :
    "solid";
  const colorValue = isHexColor(fill) ? fill : "#ffffff";

  return (
    <InspectorGroup
      title={title}
      action={
        <button
          type="button"
          className="text-xl leading-none text-slate-400 hover:text-white"
          onClick={() => onChange({ fill: fill || "#ffffff", fillOpacity: opacity || 1 })}
        >
          +
        </button>
      }
    >
      <div className="grid grid-cols-[1fr_72px] gap-2">
        <select
          className="rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
          value={fillMode}
          onChange={(e) => {
            const mode = e.target.value;
            if (mode === "solid") onChange({ fill: isHexColor(fill) ? fill : "#ffffff", backgroundImageUrl: "" });
            if (mode === "linear") onChange({ fill: "linear-gradient(135deg, #2563eb 0%, #22c55e 100%)", backgroundImageUrl: "" });
            if (mode === "radial") onChange({ fill: "radial-gradient(circle at 50% 50%, #ffffff 0%, #2563eb 100%)", backgroundImageUrl: "" });
            if (mode === "image") onChange({ backgroundImageUrl: imageUrl ?? "", fill: isHexColor(fill) ? fill : "#ffffff" });
          }}
        >
          <option value="solid">Solid</option>
          <option value="linear">Linear</option>
          <option value="radial">Radial</option>
          <option value="image">Image</option>
        </select>
        <input
          className="rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
          max={100}
          min={0}
          type="number"
          value={Math.round(opacity * 100)}
          onChange={(e) => onChange({ fillOpacity: Number(e.target.value) / 100 })}
        />
      </div>
      {fillMode === "solid" ? (
        <div className="grid grid-cols-[32px_1fr] gap-2">
          <input
            className="h-8 w-8 cursor-pointer rounded border border-white/10"
            type="color"
            value={colorValue}
            onChange={(e) => onChange({ fill: e.target.value })}
          />
          <input
            className="rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
            value={fill}
            onChange={(e) => onChange({ fill: e.target.value })}
          />
        </div>
      ) : fillMode === "image" ? (
        <>
          <ImageUploadField
            value={imageUrl ?? ""}
            onChange={(url) => onChange({ backgroundImageUrl: url })}
          />
          <SelectRow
            label="Fit"
            value={imageFit ?? "cover"}
            options={[
              { label: "Cover", value: "cover" },
              { label: "Contain", value: "contain" },
              { label: "Stretch", value: "100% 100%" },
            ]}
            onChange={(v) => onChange({ backgroundImageFit: v })}
          />
          <input
            className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
            placeholder="center, 40% 50%, top right"
            value={imagePosition ?? "center"}
            onChange={(e) => onChange({ backgroundImagePosition: e.target.value })}
          />
        </>
      ) : (
        <textarea
          className="min-h-16 w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
          value={fill}
          onChange={(e) => onChange({ fill: e.target.value })}
        />
      )}
    </InspectorGroup>
  );
}

function TypographyControl({
  values,
  onChange,
}: {
  values: {
    fontFamily?: string;
    fontSize: number;
    fontWeight: string;
    fontStyle?: string;
    textDecoration?: string;
    textTransform?: string;
    letterSpacing?: number;
    lineHeight?: number;
    paragraphSpacing?: number;
    textAlign?: string;
  };
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <InspectorGroup title="Typography">
      <input
        list="font-family-suggestions"
        className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
        placeholder="Inter, Arial, sans-serif"
        value={values.fontFamily ?? "Inter, Arial, sans-serif"}
        onChange={(e) => onChange({ fontFamily: e.target.value })}
      />
      <datalist id="font-family-suggestions">
        <option value="Inter, Arial, sans-serif" />
        <option value="Arial, Helvetica, sans-serif" />
        <option value="Helvetica Neue, Arial, sans-serif" />
        <option value="Georgia, serif" />
        <option value="Times New Roman, serif" />
        <option value="system-ui, sans-serif" />
        <option value="ui-serif, Georgia, serif" />
        <option value="ui-monospace, SFMono-Regular, Menlo, monospace" />
      </datalist>
      <div className="grid grid-cols-2 gap-2">
        <NumberRow label="Size" min={6} value={values.fontSize} onChange={(v) => onChange({ fontSize: v })} />
        <SelectRow
          label="Weight"
          value={values.fontWeight}
          options={[
            { label: "Thin", value: "100" },
            { label: "Light", value: "300" },
            { label: "Regular", value: "normal" },
            { label: "Medium", value: "medium" },
            { label: "Semi", value: "semibold" },
            { label: "Bold", value: "bold" },
            { label: "Black", value: "900" },
          ]}
          onChange={(v) => onChange({ fontWeight: v })}
        />
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[
          { label: "I", key: "fontStyle", active: values.fontStyle === "italic", value: values.fontStyle === "italic" ? "normal" : "italic" },
          { label: "U", key: "textDecoration", active: values.textDecoration === "underline", value: values.textDecoration === "underline" ? "none" : "underline" },
          { label: "TT", key: "textTransform", active: values.textTransform === "uppercase", value: values.textTransform === "uppercase" ? "none" : "uppercase" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={cn("rounded-lg px-2 py-1.5 text-xs font-semibold transition", item.active ? "bg-[#68a1ff] text-white" : "bg-white/5 text-slate-300 hover:bg-white/10")}
            onClick={() => onChange({ [item.key]: item.value })}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberRow label="Line" min={0.8} max={3} step={0.05} value={values.lineHeight ?? 1.4} onChange={(v) => onChange({ lineHeight: v })} />
        <NumberRow label="Letter" min={-20} max={80} step={0.1} value={values.letterSpacing ?? 0} onChange={(v) => onChange({ letterSpacing: v })} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberRow label="Para" min={0} max={120} value={values.paragraphSpacing ?? 0} onChange={(v) => onChange({ paragraphSpacing: v })} />
        {values.textAlign && (
          <SelectRow
            label="Align"
            value={values.textAlign}
            options={[
              { label: "Left", value: "left" },
              { label: "Center", value: "center" },
              { label: "Right", value: "right" },
            ]}
            onChange={(v) => onChange({ textAlign: v })}
          />
        )}
      </div>
    </InspectorGroup>
  );
}

function EffectsControl({
  boxShadow,
  filterBlur,
  backdropBlur,
  blendMode,
  rotation,
  onChange,
}: {
  boxShadow: string;
  filterBlur: number;
  backdropBlur: number;
  blendMode: ElementBlendMode;
  rotation: number;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <InspectorGroup
      title="Effects"
      action={
        <button
          type="button"
          className="text-xl leading-none text-slate-400 hover:text-white"
          onClick={() => onChange({ boxShadow: boxShadow || "0 18px 60px rgba(15,23,42,0.24)" })}
        >
          +
        </button>
      }
    >
      <NumberRow label="Rotate" min={-180} max={180} value={rotation} onChange={(v) => onChange({ rotation: v })} />
      <div className="block">
        <span className="mb-1.5 block text-xs text-slate-400">Shadow</span>
        <div className="mb-2 flex gap-1">
          {(
            [
              { label: "None", value: "" },
              { label: "Soft", value: "0 4px 16px rgba(0,0,0,0.12)" },
              { label: "Medium", value: "0 8px 32px rgba(0,0,0,0.2)" },
              { label: "Strong", value: "0 24px 80px rgba(15,23,42,0.3)" },
            ] as const
          ).map(({ label, value }) => (
            <button
              key={label}
              type="button"
              className={`flex-1 rounded-lg py-1 text-[10px] transition ${
                boxShadow === value
                  ? "bg-[#68a1ff] text-white"
                  : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
              }`}
              onClick={() => onChange({ boxShadow: value })}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-[#68a1ff]"
          placeholder="custom: e.g. 0 8px 32px rgba(0,0,0,0.2)"
          value={boxShadow}
          onChange={(e) => onChange({ boxShadow: e.target.value })}
        />
      </div>
      <NumberRow label="Layer blur" min={0} max={80} step={0.5} value={filterBlur} onChange={(v) => onChange({ filterBlur: v })} />
      <NumberRow label="Backdrop blur" min={0} max={80} step={0.5} value={backdropBlur} onChange={(v) => onChange({ backdropBlur: v })} />
      <SelectRow
        label="Blend"
        value={blendMode}
        options={BLEND_MODE_OPTIONS}
        onChange={(v) => onChange({ mixBlendMode: v as ElementBlendMode })}
      />
    </InspectorGroup>
  );
}

// ─── Interaction card ─────────────────────────────────────────────────────────

const TRIGGER_OPTIONS: { value: InteractionTrigger; label: string }[] = [
  { value: "page-load",        label: "Page load"       },
  { value: "scroll-into-view", label: "On scroll"       },
  { value: "scroll-parallax",  label: "Parallax scroll" },
  { value: "hover",            label: "On hover"        },
  { value: "click",            label: "On click"        },
];

const ANIMATION_EFFECT_OPTIONS: { value: AnimationEffect | "navigate"; label: string }[] = [
  { value: "fade-in",    label: "Fade in"    },
  { value: "slide-up",   label: "Slide up"   },
  { value: "slide-down", label: "Slide down" },
  { value: "slide-left", label: "Slide left" },
  { value: "slide-right",label: "Slide right"},
  { value: "scale-up",   label: "Scale up"   },
  { value: "bounce",     label: "Bounce"     },
  { value: "pulse",      label: "Pulse"      },
];

function InteractionCard({
  ix,
  elementId,
  pages,
  onChange,
  onDelete,
}: {
  ix: ElementInteraction;
  elementId: string;
  pages: PageSummary[];
  onChange: (updated: ElementInteraction) => void;
  onDelete: () => void;
}) {
  const isParallax  = ix.trigger === "scroll-parallax";
  const isNavigate  = ix.action === "navigate";
  const effectValue: string = isNavigate ? "navigate" : (ix.effect ?? "fade-in");
  const isSlide     = typeof ix.effect === "string" && ix.effect.startsWith("slide");
  const isScale     = ix.effect === "scale-up";
  const canLoop     = !isNavigate && !isParallax && ix.effect !== undefined;
  const canReverse  = ix.trigger === "hover" && !isNavigate;
  const canStagger  = ix.trigger === "scroll-into-view" && !isNavigate;

  const effectOptions = ix.trigger === "click"
    ? [{ value: "navigate", label: "Navigate to page" }, ...ANIMATION_EFFECT_OPTIONS]
    : ANIMATION_EFFECT_OPTIONS;

  function handleEffectChange(val: string) {
    if (val === "navigate") {
      onChange({ ...ix, action: "navigate", effect: undefined, targetPageId: pages[0]?.id ?? "", targetSlug: pages[0]?.slug ?? "", transition: ix.transition ?? "none" });
    } else {
      onChange({ ...ix, action: undefined, effect: val as AnimationEffect, targetPageId: undefined, targetSlug: undefined });
    }
  }

  function previewAnimation() {
    window.dispatchEvent(new CustomEvent("cms-preview-interaction", { detail: { elementId, interaction: ix } }));
  }

  const ROW = "w-full rounded-lg border border-white/10 bg-[#1a1c1f] px-2 py-1.5 text-[11px] text-white outline-none focus:border-[#68a1ff]";
  const TOGGLE = (active: boolean) =>
    `rounded px-2 py-0.5 text-[10px] transition ${active ? "bg-[#68a1ff] text-white" : "bg-white/5 text-slate-500 hover:bg-white/10 hover:text-white"}`;

  return (
    <div className="space-y-2 rounded-xl border border-white/8 bg-[#181a1d] p-2.5">
      {/* Trigger → Effect row */}
      <div className="flex items-center gap-1.5">
        <select className={`flex-1 ${ROW}`} value={ix.trigger}
          onChange={(e) => onChange({ ...ix, trigger: e.target.value as InteractionTrigger })}>
          {TRIGGER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {!isParallax && (
          <>
            <span className="text-[10px] text-slate-600">→</span>
            <select className={`flex-1 ${ROW}`} value={effectValue}
              onChange={(e) => handleEffectChange(e.target.value)}>
              {effectOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </>
        )}
        <button type="button" onClick={onDelete}
          className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-slate-600 hover:text-rose-400">
          ✕
        </button>
      </div>

      {/* Parallax controls */}
      {isParallax && (
        <div className="grid grid-cols-2 gap-1.5">
          <label className="block">
            <span className="mb-0.5 block text-[9px] text-slate-600">Speed (0=fixed, 0.5=slow, 1=normal)</span>
            <input type="number" min={-2} max={2} step={0.05} className={ROW}
              value={ix.parallaxSpeed ?? 0.3}
              onChange={(e) => onChange({ ...ix, parallaxSpeed: Number(e.target.value) })} />
          </label>
          <label className="block">
            <span className="mb-0.5 block text-[9px] text-slate-600">Axis</span>
            <select className={ROW} value={ix.parallaxAxis ?? "y"}
              onChange={(e) => onChange({ ...ix, parallaxAxis: e.target.value as "x" | "y" })}>
              <option value="y">Vertical (Y)</option>
              <option value="x">Horizontal (X)</option>
            </select>
          </label>
        </div>
      )}

      {/* Navigate controls */}
      {isNavigate && (
        <div className="space-y-1.5">
          <select className={ROW} value={ix.targetPageId ?? ""}
            onChange={(e) => {
              const page = pages.find((p) => p.id === e.target.value);
              onChange({ ...ix, targetPageId: e.target.value, targetSlug: page?.slug ?? "" });
            }}>
            {pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500">Transition</span>
            <select className={`flex-1 ${ROW}`} value={ix.transition ?? "none"}
              onChange={(e) => onChange({ ...ix, transition: e.target.value as "none" | "fade" })}>
              <option value="none">None</option>
              <option value="fade">Fade</option>
            </select>
          </div>
        </div>
      )}

      {/* Animation timing controls */}
      {!isNavigate && !isParallax && ix.effect && (
        <div className="grid grid-cols-3 gap-1.5">
          <label className="block">
            <span className="mb-0.5 block text-[9px] text-slate-600">Duration</span>
            <div className="flex items-center gap-1">
              <input type="number" min={0.1} max={5} step={0.1} className={ROW}
                value={ix.duration ?? 0.5}
                onChange={(e) => onChange({ ...ix, duration: Number(e.target.value) })} />
              <span className="text-[9px] text-slate-600">s</span>
            </div>
          </label>
          <label className="block">
            <span className="mb-0.5 block text-[9px] text-slate-600">Delay</span>
            <div className="flex items-center gap-1">
              <input type="number" min={0} max={5} step={0.1} className={ROW}
                value={ix.delay ?? 0}
                onChange={(e) => onChange({ ...ix, delay: Number(e.target.value) })} />
              <span className="text-[9px] text-slate-600">s</span>
            </div>
          </label>
          <label className="block">
            <span className="mb-0.5 block text-[9px] text-slate-600">Easing</span>
            <select className={ROW} value={ix.easing ?? "ease-out"}
              onChange={(e) => onChange({ ...ix, easing: e.target.value as InteractionEasing })}>
              <option value="ease">Ease</option>
              <option value="ease-in">In</option>
              <option value="ease-out">Out</option>
              <option value="ease-in-out">In-Out</option>
              <option value="linear">Linear</option>
            </select>
          </label>
          {(isSlide || isScale) && (
            <label className="col-span-3 block">
              <span className="mb-0.5 block text-[9px] text-slate-600">
                {isSlide ? "Distance (px)" : "Scale from"}
              </span>
              <input type="number"
                min={isSlide ? 4 : 0.1} max={isSlide ? 300 : 0.99} step={isSlide ? 4 : 0.05}
                className={ROW}
                value={isSlide ? (ix.distance ?? 48) : (ix.scale ?? 0.85)}
                onChange={(e) => onChange(isSlide ? { ...ix, distance: Number(e.target.value) } : { ...ix, scale: Number(e.target.value) })} />
            </label>
          )}
        </div>
      )}

      {/* Behaviour toggles + preview */}
      {!isParallax && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {canLoop && (
            <button type="button" className={TOGGLE(!!ix.loop)}
              onClick={() => onChange({ ...ix, loop: !ix.loop })}>
              ↻ Loop
            </button>
          )}
          {canReverse && (
            <button type="button" className={TOGGLE(!!ix.reverseOnLeave)}
              onClick={() => onChange({ ...ix, reverseOnLeave: !ix.reverseOnLeave })}>
              ⇆ Reverse on leave
            </button>
          )}
          {canStagger && (
            <button type="button" className={TOGGLE(ix.stagger !== undefined)}
              onClick={() => onChange({ ...ix, stagger: ix.stagger !== undefined ? undefined : 0.1 })}>
              ≋ Stagger
            </button>
          )}
          {canStagger && ix.stagger !== undefined && (
            <div className="flex items-center gap-1 ml-1">
              <input type="number" min={0.02} max={1} step={0.02}
                className="w-14 rounded border border-white/10 bg-[#1a1c1f] px-1.5 py-0.5 text-[10px] text-white outline-none focus:border-[#68a1ff]"
                value={ix.stagger}
                onChange={(e) => onChange({ ...ix, stagger: Number(e.target.value) })} />
              <span className="text-[9px] text-slate-600">s/item</span>
            </div>
          )}
          {ix.effect && (
            <button type="button"
              className="ml-auto rounded px-2 py-0.5 text-[10px] text-[#68a1ff] transition hover:text-white"
              onClick={previewAnimation}>
              ▶ Preview
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Element inspector panel ──────────────────────────────────────────────────

function ElementInspector({
  element,
  elements,
  pages,
  sections,
  frameWidth,
  viewport,
  onElementChange,
  onElementDelete,
}: {
  element: FreeElement;
  elements: FreeElement[];
  pages: PageSummary[];
  sections: PageSectionInstance[];
  /** Pixel width of the current frame — used to convert % ↔ px for section-scoped elements. */
  frameWidth: number;
  viewport: FrameViewportPreset;
  onElementChange: (updates: Partial<FreeElement>) => void;
  onElementDelete: () => void;
}) {
  function change(updates: Partial<FreeElement>) {
    onElementChange(updates);
  }

  const viewportOverride = element.responsive?.[viewport];
  const currentX = element.sectionId
    ? Math.round((viewportOverride?.xPct ?? element.xPct ?? element.x / frameWidth) * frameWidth)
    : (viewportOverride?.x ?? element.x);
  const currentY = viewportOverride?.y ?? element.y;
  const currentWidth = element.sectionId
    ? Math.round((viewportOverride?.widthPct ?? element.widthPct ?? element.width / frameWidth) * frameWidth)
    : (viewportOverride?.width ?? element.width);
  const currentHeight = viewportOverride?.height ?? element.height;
  const currentOpacity = viewportOverride?.opacity ?? element.opacity;
  const currentVisibility =
    viewportOverride?.visible !== undefined
      ? viewportOverride.visible === false
        ? "hidden"
        : "visible"
      : viewport === "mobile" && element.mobile?.visible === false
      ? "hidden"
      : viewport === "desktop" && element.desktop?.visible === false
      ? "hidden"
      : "visible";
  const currentRotation = viewportOverride?.rotation ?? element.rotation ?? 0;
  const currentClipShape = viewportOverride?.clipShape ?? element.clipShape ?? "none";
  const currentCustomClipPath = viewportOverride?.customClipPath ?? element.customClipPath ?? "";
  const currentBoxShadow = viewportOverride?.boxShadow ?? element.boxShadow ?? "";
  const currentFilterBlur = viewportOverride?.filterBlur ?? element.filterBlur ?? 0;
  const currentBackdropBlur = viewportOverride?.backdropBlur ?? element.backdropBlur ?? 0;
  const currentBlendMode = viewportOverride?.mixBlendMode ?? element.mixBlendMode ?? "normal";

  function changeViewport(patch: Parameters<typeof patchViewportOverride>[2]) {
    change(patchViewportOverride(element, viewport, patch));
  }

  function clearViewportOverride() {
    const responsive = { ...(element.responsive ?? {}) };
    delete responsive[viewport];
    change({ responsive });
  }

  const scopedSection = element.sectionId
    ? sections.find((s) => s.id === element.sectionId)
    : null;
  const maskCandidates = elements.filter(
    (candidate) =>
      candidate.id !== element.id &&
      candidate.sectionId === element.sectionId,
  );

  return (
    <div className="space-y-4">
      {/* Section scope badge */}
      {scopedSection && (
        <div className="flex items-center gap-2 rounded-xl border border-[#4d8dff]/30 bg-[#4d8dff]/8 px-3 py-2">
          <div className="h-2 w-2 rounded-full bg-[#4d8dff]" />
          <span className="text-xs text-slate-300">
            Inside <span className="font-medium text-white">{getSectionDefinition(scopedSection.type).label}</span> section
          </span>
        </div>
      )}
      {/* Name */}
      <div>
        <label className="block">
          <span className="mb-1 block text-xs uppercase tracking-[0.18em] text-slate-500">Name</span>
          <input
            className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-sm text-white outline-none focus:border-[#68a1ff]"
            value={element.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          className={cn(
            "rounded-xl border px-3 py-2 text-xs font-semibold transition",
            element.locked
              ? "border-amber-400/25 bg-amber-500/12 text-amber-100"
              : "border-white/10 bg-white/4 text-slate-300 hover:bg-white/8",
          )}
          onClick={() => change({ locked: !element.locked })}
          type="button"
        >
          {element.locked ? "Locked" : "Unlocked"}
        </button>
        <button
          className="rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-white/8"
          onClick={() => changeViewport({ visible: currentVisibility === "hidden" })}
          type="button"
        >
          {currentVisibility === "hidden" ? "Show layer" : "Hide layer"}
        </button>
      </div>

      <InspectorGroup title="Mask">
        {maskCandidates.length > 0 ? (
          <>
            <SelectRow
              label="Clip to"
              value={element.maskElementId ?? ""}
              options={[
                { label: "None", value: "" },
                ...maskCandidates.map((candidate) => ({
                  label: candidate.name || elementTypeLabel(candidate.type),
                  value: candidate.id,
                })),
              ]}
              onChange={(v) => change({ maskElementId: v || undefined })}
            />
            <p className="text-[11px] leading-5 text-slate-500">
              Clips this layer to the selected layer bounds, so text, images, and shapes cannot visually spill outside the chosen mask.
            </p>
          </>
        ) : (
          <p className="text-[11px] leading-5 text-slate-500">
            Add another layer in this group to use it as a mask target.
          </p>
        )}
      </InspectorGroup>

      {/* Geometry */}
      <div className="rounded-2xl border border-white/8 bg-white/3 p-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Geometry</p>
          <div className="flex items-center gap-2">
            {viewportOverride && (
              <button
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300 transition hover:bg-white/10"
                onClick={clearViewportOverride}
                type="button"
              >
                Reset
              </button>
            )}
            <span className="rounded-full border border-[#4d8dff]/30 bg-[#4d8dff]/8 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9dc1ff]">
              {viewport === "desktop" ? "Desktop / base" : `${viewport} override`}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {element.sectionId ? (
            // Section-scoped: show pixel controls, save responsive % for horizontal values.
            <>
              <label className="block">
                <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-slate-500">X px</span>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
                  min="0" step="1" type="number"
                  value={Math.round(currentX)}
                  onChange={(e) => {
                    const px = Number(e.target.value);
                    changeViewport({ xPct: px / frameWidth, x: Math.round(px) });
                  }}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-slate-500">Y px</span>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
                  min="0" step="1" type="number"
                  value={Math.round(currentY)}
                  onChange={(e) => changeViewport({ y: Number(e.target.value) })}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-slate-500">W px</span>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
                  min="1" step="1" type="number"
                  value={Math.round(currentWidth)}
                  onChange={(e) => {
                    const px = Math.max(1, Number(e.target.value));
                    changeViewport({ widthPct: px / frameWidth, width: Math.round(px) });
                  }}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-slate-500">H px</span>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
                  min="0" step="1" type="number"
                  value={Math.round(currentHeight)}
                  onChange={(e) => changeViewport({ height: Number(e.target.value) })}
                />
              </label>
            </>
          ) : (
            // Page-level: all in pixels
            ([
              { key: "x", value: currentX },
              { key: "y", value: currentY },
              { key: "width", value: currentWidth },
              { key: "height", value: currentHeight },
            ] as const).map((item) => (
              <label key={item.key} className="block">
                <span className="mb-1 block text-[10px] uppercase tracking-[0.16em] text-slate-500">{item.key.toUpperCase()}</span>
                <input
                  className="w-full rounded-lg border border-white/10 bg-[#181a1d] px-2 py-1.5 text-xs text-white outline-none focus:border-[#68a1ff]"
                  min="0" step="1" type="number"
                  value={Math.round(item.value)}
                  onChange={(e) => changeViewport({ [item.key]: Number(e.target.value) })}
                />
              </label>
            ))
          )}
        </div>
        <div className="mt-2 space-y-2">
          <NumberRow
            label="Opacity"
            max={1}
            min={0}
            step={0.01}
            value={currentOpacity}
            onChange={(v) => changeViewport({ opacity: v })}
          />
          <NumberRow
            label="Layer order"
            min={0}
            value={element.zIndex}
            onChange={(v) => change({ zIndex: Math.round(v) })}
          />
          <SelectRow
            label={`On ${viewport}`}
            value={currentVisibility}
            options={[
              { label: "Visible", value: "visible" },
              { label: "Hidden",  value: "hidden"  },
            ]}
            onChange={(v) => changeViewport({ visible: v !== "hidden" })}
          />
        </div>
      </div>

      {/* Appearance */}
      <div className="rounded-2xl border border-white/8 bg-white/3 p-3">
        <p className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">Appearance</p>
        <div className="space-y-2">
          <SelectRow
            label="Mask"
            value={currentClipShape}
            options={CLIP_SHAPE_OPTIONS}
            onChange={(v) => changeViewport({ clipShape: v as ElementClipShape })}
          />
          <div className="block">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs text-slate-400">Clip-path override</span>
              <span className="text-[10px] italic text-slate-600">overrides Mask above</span>
            </div>
            <input
              className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none placeholder:text-slate-600 focus:border-[#68a1ff]"
              placeholder="e.g. polygon(0 0, 100% 0, 50% 100%)"
              value={currentCustomClipPath}
              onChange={(e) => changeViewport({ customClipPath: e.target.value })}
            />
          </div>
          <EffectsControl
            backdropBlur={currentBackdropBlur}
            blendMode={currentBlendMode}
            boxShadow={currentBoxShadow}
            filterBlur={currentFilterBlur}
            rotation={currentRotation}
            onChange={(patch) => changeViewport(patch)}
          />
          {element.type === "rectangle" && (
            <>
              <FillControl
                fill={viewportOverride?.fill ?? (element as RectangleElement).fill}
                imageFit={viewportOverride?.backgroundImageFit ?? (element as RectangleElement).backgroundImageFit ?? "cover"}
                imagePosition={viewportOverride?.backgroundImagePosition ?? (element as RectangleElement).backgroundImagePosition ?? "center"}
                imageUrl={viewportOverride?.backgroundImageUrl ?? (element as RectangleElement).backgroundImageUrl ?? ""}
                opacity={viewportOverride?.fillOpacity ?? (element as RectangleElement).fillOpacity ?? 1}
                onChange={(patch) => changeViewport(patch)}
              />
              <NumberRow label="Radius" value={viewportOverride?.borderRadius ?? (element as RectangleElement).borderRadius} onChange={(v) => changeViewport({ borderRadius: v })} />
              <InspectorGroup
                title="Stroke"
                action={
                  <button
                    type="button"
                    className="text-xl leading-none text-slate-400 hover:text-white"
                    onClick={() => changeViewport({ borderWidth: Math.max(1, viewportOverride?.borderWidth ?? (element as RectangleElement).borderWidth), borderColor: viewportOverride?.borderColor ?? ((element as RectangleElement).borderColor || "#000000") })}
                  >
                    +
                  </button>
                }
              >
                <NumberRow label="Weight" value={viewportOverride?.borderWidth ?? (element as RectangleElement).borderWidth} onChange={(v) => changeViewport({ borderWidth: v })} />
                <ColorRow label="Color" value={viewportOverride?.borderColor ?? (element as RectangleElement).borderColor} onChange={(v) => changeViewport({ borderColor: v })} />
              </InspectorGroup>
              <div className="block pt-2">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">Image fill</span>
                <ImageUploadField
                  value={viewportOverride?.backgroundImageUrl ?? (element as RectangleElement).backgroundImageUrl ?? ""}
                  onChange={(url) => changeViewport({ backgroundImageUrl: url })}
                />
              </div>
              <SelectRow
                label="Fill fit"
                value={viewportOverride?.backgroundImageFit ?? (element as RectangleElement).backgroundImageFit ?? "cover"}
                options={[
                  { label: "Cover", value: "cover" },
                  { label: "Contain", value: "contain" },
                  { label: "Stretch", value: "100% 100%" },
                ]}
                onChange={(v) => changeViewport({ backgroundImageFit: v as "cover" | "contain" | "100% 100%" })}
              />
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Fill position</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  placeholder="center, 40% 50%, top right"
                  value={viewportOverride?.backgroundImagePosition ?? (element as RectangleElement).backgroundImagePosition ?? "center"}
                  onChange={(e) => changeViewport({ backgroundImagePosition: e.target.value })}
                />
              </label>
            </>
          )}
          {element.type === "text" && (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Content</span>
                <textarea
                  className="min-h-[80px] w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  value={(element as TextElement).content}
                  onChange={(e) => change({ content: e.target.value } as Partial<TextElement>)}
                />
              </label>
              <ColorRow label="Color" value={viewportOverride?.color ?? (element as TextElement).color} onChange={(v) => changeViewport({ color: v })} />
              <TypographyControl
                values={{
                  fontFamily: viewportOverride?.fontFamily ?? (element as TextElement).fontFamily,
                  fontSize: viewportOverride?.fontSize ?? (element as TextElement).fontSize,
                  fontWeight: viewportOverride?.fontWeight ?? (element as TextElement).fontWeight,
                  fontStyle: viewportOverride?.fontStyle ?? (element as TextElement).fontStyle,
                  textDecoration: viewportOverride?.textDecoration ?? (element as TextElement).textDecoration,
                  textTransform: viewportOverride?.textTransform ?? (element as TextElement).textTransform,
                  letterSpacing: viewportOverride?.letterSpacing ?? (element as TextElement).letterSpacing,
                  lineHeight: viewportOverride?.lineHeight ?? (element as TextElement).lineHeight,
                  paragraphSpacing: viewportOverride?.paragraphSpacing ?? (element as TextElement).paragraphSpacing,
                  textAlign: viewportOverride?.textAlign ?? (element as TextElement).textAlign,
                }}
                onChange={(patch) => changeViewport(patch)}
              />
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Fallback href</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  placeholder="/page or https://..."
                  value={(element as TextElement).href ?? ""}
                  onChange={(e) => change({ href: e.target.value } as Partial<TextElement>)}
                />
              </label>
            </>
          )}
          {element.type === "image" && (
            <>
              <div className="block">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">Image</span>
                <ImageUploadField
                  value={(element as ImageElement).src}
                  onChange={(url) => change({ src: url } as Partial<ImageElement>)}
                />
              </div>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Alt text</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  value={(element as ImageElement).alt}
                  onChange={(e) => change({ alt: e.target.value } as Partial<ImageElement>)}
                />
              </label>
              <SelectRow label="Fit" value={viewportOverride?.objectFit ?? (element as ImageElement).objectFit} options={[
                { label: "Cover", value: "cover" }, { label: "Contain", value: "contain" }, { label: "Fill", value: "fill" },
              ]} onChange={(v) => changeViewport({ objectFit: v as "cover" | "contain" | "fill" })} />
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Focal position</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  placeholder="center, 35% 45%, top right"
                  value={viewportOverride?.objectPosition ?? (element as ImageElement).objectPosition ?? "center"}
                  onChange={(e) => changeViewport({ objectPosition: e.target.value })}
                />
              </label>
              <NumberRow label="Radius" value={viewportOverride?.borderRadius ?? (element as ImageElement).borderRadius} onChange={(v) => changeViewport({ borderRadius: v })} />
            </>
          )}
          {element.type === "vector" && (
            <>
              <FillControl
                fill={viewportOverride?.fill ?? (element as VectorElement).fill}
                opacity={viewportOverride?.fillOpacity ?? (element as VectorElement).fillOpacity ?? 1}
                onChange={(patch) => changeViewport(patch)}
              />
              <InspectorGroup
                title="Stroke"
                action={
                  <button
                    type="button"
                    className="text-xl leading-none text-slate-400 hover:text-white"
                    onClick={() => changeViewport({ borderWidth: Math.max(1, viewportOverride?.borderWidth ?? (element as VectorElement).borderWidth), borderColor: viewportOverride?.borderColor ?? ((element as VectorElement).borderColor || "#000000") })}
                  >
                    +
                  </button>
                }
              >
                <NumberRow label="Weight" value={viewportOverride?.borderWidth ?? (element as VectorElement).borderWidth} onChange={(v) => changeViewport({ borderWidth: v })} />
                <ColorRow label="Color" value={viewportOverride?.borderColor ?? (element as VectorElement).borderColor} onChange={(v) => changeViewport({ borderColor: v })} />
              </InspectorGroup>
              <SelectRow
                label="Path"
                value={(element as VectorElement).closed ? "closed" : "open"}
                options={[
                  { label: "Closed shape", value: "closed" },
                  { label: "Open path", value: "open" },
                ]}
                onChange={(v) => change({ closed: v === "closed" } as Partial<VectorElement>)}
              />
              <p className="text-[11px] leading-5 text-slate-500">
                Drawn vector with {(element as VectorElement).points.length} points. Resize the box, then tune fill, stroke, effects, masks, and blend just like any other layer.
              </p>
            </>
          )}
          {element.type === "button" && (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Label</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  value={(element as ButtonElement).label}
                  onChange={(e) => change({ label: e.target.value } as Partial<ButtonElement>)}
                />
              </label>
              <FillControl
                fill={viewportOverride?.fill ?? (element as ButtonElement).fill}
                opacity={viewportOverride?.fillOpacity ?? (element as ButtonElement).fillOpacity ?? 1}
                onChange={(patch) => changeViewport(patch)}
              />
              <ColorRow label="Text color" value={viewportOverride?.textColor ?? (element as ButtonElement).textColor} onChange={(v) => changeViewport({ textColor: v })} />
              <NumberRow label="Radius" value={viewportOverride?.borderRadius ?? (element as ButtonElement).borderRadius} onChange={(v) => changeViewport({ borderRadius: v })} />
              <TypographyControl
                values={{
                  fontFamily: viewportOverride?.fontFamily ?? (element as ButtonElement).fontFamily,
                  fontSize: viewportOverride?.fontSize ?? (element as ButtonElement).fontSize,
                  fontWeight: viewportOverride?.fontWeight ?? (element as ButtonElement).fontWeight,
                  fontStyle: viewportOverride?.fontStyle ?? (element as ButtonElement).fontStyle,
                  textDecoration: viewportOverride?.textDecoration ?? (element as ButtonElement).textDecoration,
                  letterSpacing: viewportOverride?.letterSpacing ?? (element as ButtonElement).letterSpacing,
                  lineHeight: 1,
                }}
                onChange={(patch) => changeViewport(patch)}
              />
              <InspectorGroup
                title="Stroke"
                action={
                  <button
                    type="button"
                    className="text-xl leading-none text-slate-400 hover:text-white"
                    onClick={() => changeViewport({ borderWidth: Math.max(1, viewportOverride?.borderWidth ?? (element as ButtonElement).borderWidth), borderColor: viewportOverride?.borderColor ?? ((element as ButtonElement).borderColor || "#000000") })}
                  >
                    +
                  </button>
                }
              >
                <NumberRow label="Weight" value={viewportOverride?.borderWidth ?? (element as ButtonElement).borderWidth} onChange={(v) => changeViewport({ borderWidth: v })} />
                <ColorRow label="Border color" value={viewportOverride?.borderColor ?? (element as ButtonElement).borderColor} onChange={(v) => changeViewport({ borderColor: v })} />
              </InspectorGroup>
              <label className="block">
                <span className="mb-1 block text-xs text-slate-400">Fallback href</span>
                <input
                  className="w-full rounded-xl border border-white/10 bg-[#181a1d] px-3 py-2 text-xs text-white outline-none focus:border-[#68a1ff]"
                  placeholder="/page or https://..."
                  value={(element as ButtonElement).href}
                  onChange={(e) => change({ href: e.target.value } as Partial<ButtonElement>)}
                />
              </label>
            </>
          )}
        </div>
      </div>

      {/* Interactions */}
      <div className="rounded-2xl border border-white/8 bg-white/3 p-3">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Interactions</p>
          <button
            type="button"
            className="text-xs text-[#68a1ff] hover:text-white"
            onClick={() =>
              change({
                interactions: [
                  ...element.interactions,
                  {
                    id: crypto.randomUUID(),
                    trigger: "scroll-into-view" as const,
                    effect: "fade-in" as const,
                    duration: 0.6,
                    delay: 0,
                    easing: "ease-out" as const,
                    distance: 48,
                  },
                ],
              })
            }
          >
            + Add
          </button>
        </div>
        {element.interactions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No interactions yet. Click + Add to animate this element on scroll, hover, click, or page load.
          </p>
        ) : (
          <div className="space-y-2">
            {element.interactions.map((ix, i) => (
              <InteractionCard
                key={ix.id ?? i}
                ix={ix}
                elementId={element.id}
                pages={pages}
                onChange={(updated) =>
                  change({
                    interactions: element.interactions.map((x, j) => (j === i ? updated : x)),
                  })
                }
                onDelete={() =>
                  change({
                    interactions: element.interactions.filter((_, j) => j !== i),
                  })
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Delete */}
      <button
        className="w-full rounded-2xl border border-rose-400/20 bg-rose-500/8 px-4 py-2.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/14"
        onClick={onElementDelete}
        type="button"
      >
        Delete element
      </button>
    </div>
  );
}

// ─── Section inspector ────────────────────────────────────────────────────────

function SectionInspector({
  section,
  allSections,
  currentElements,
  selectedSubTarget,
  activeViewport,
  onSectionChange,
  onSectionDelete,
  onSectionMove,
  onAddNavbarLink,
  onAddNavbarMobileItem,
  onAddHeroItem,
  onAddSectionItem,
  onSeedSection,
  onSeedHero,
  onSyncNavbar,
}: {
  section: PageSectionInstance;
  allSections: PageSectionInstance[];
  currentElements: FreeElement[];
  selectedSubTarget: SectionSubTarget;
  activeViewport: FrameViewportPreset;
  onSectionChange: (id: string, props: Record<string, unknown>) => void;
  onSectionDelete: (id: string) => void;
  onSectionMove: (id: string, dir: "up" | "down") => void;
  onAddNavbarLink: (sectionId: string) => void;
  onAddNavbarMobileItem: (
    sectionId: string,
    kind: NavbarMobileBarItemKind,
  ) => void;
  onAddHeroItem: (
    sectionId: string,
    kind: "text" | "button" | "image" | "shape",
  ) => void;
  onAddSectionItem: (
    sectionId: string,
    kind: EditableSectionItemKind,
  ) => void;
  onSeedSection: (sectionId: string) => void;
  onSeedHero: (sectionId: string, preset?: HeroSeedPreset) => void;
  onSyncNavbar?: (props: Record<string, unknown>) => void;
}) {
  const definition = getSectionDefinition(section.type);
  const props = mergeSectionProps(definition.defaultProps, section.props);
  const idx = allSections.findIndex((s) => s.id === section.id);
  const navbarDesktopLinks = currentElements.filter(
    (el) => el.sectionId === section.id && el.type === "text" && el.name !== "Logo",
  ).length;
  const navbarMobileBarItems = currentElements.filter(
    (el) => el.sectionId === section.id && el.desktop?.visible === false,
  ).length;
  const filledMobileSlots = NAVBAR_LINK_SLOTS.filter(({ labelKey }) => {
    const value = props[labelKey];
    return typeof value === "string" && value.trim().length > 0;
  }).length;
  const heroElements = currentElements.filter((el) => el.sectionId === section.id);
  const heroElementCounts = {
    text: heroElements.filter((el) => el.type === "text").length,
    button: heroElements.filter((el) => el.type === "button").length,
    image: heroElements.filter((el) => el.type === "image").length,
    shape: heroElements.filter((el) => el.type === "rectangle").length,
  };
  const editableSectionElements = currentElements.filter((el) => el.sectionId === section.id);
  const editableSectionElementCounts = {
    text: editableSectionElements.filter((el) => el.type === "text").length,
    button: editableSectionElements.filter((el) => el.type === "button").length,
    image: editableSectionElements.filter((el) => el.type === "image").length,
    shape: editableSectionElements.filter((el) => el.type === "rectangle").length,
  };
  const clipChildren = props.clipChildren !== false;
  const selectedLinkSlot =
    selectedSubTarget?.kind === "link" && selectedSubTarget.index !== undefined
      ? NAVBAR_LINK_SLOTS[selectedSubTarget.index] ?? null
      : null;
  const navbarTargetFields =
    section.type === "navbar" && selectedSubTarget
        ? selectedSubTarget.kind === "hamburger"
        ? [
            { key: "hamburgerClosedIcon", label: "Closed icon", type: "select" as const, options: [
              { label: "Bars", value: "bars" },
              { label: "Dots", value: "dots" },
              { label: "Grid", value: "grid" },
              { label: "Plus", value: "plus" },
              { label: "Minus", value: "minus" },
              { label: "X", value: "x" },
            ] },
            { key: "hamburgerOpenIcon", label: "Open icon", type: "select" as const, options: [
              { label: "X", value: "x" },
              { label: "Minus", value: "minus" },
              { label: "Plus", value: "plus" },
              { label: "Bars", value: "bars" },
              { label: "Dots", value: "dots" },
              { label: "Grid", value: "grid" },
            ] },
            { key: "hamburgerColor", label: "Closed icon", type: "color" as const },
            { key: "hamburgerOpenColor", label: "Open icon", type: "color" as const },
            { key: "hamburgerButtonBg", label: "Closed bg", type: "color" as const },
            { key: "hamburgerOpenButtonBg", label: "Open bg", type: "color" as const },
            { key: "hamburgerButtonBorderColor", label: "Closed border", type: "color" as const },
            { key: "hamburgerOpenButtonBorderColor", label: "Open border", type: "color" as const },
            { key: "hamburgerButtonSize", label: "Button size", type: "number" as const, min: 24, max: 120 },
            { key: "hamburgerButtonRadius", label: "Button radius", type: "number" as const, min: 0, max: 999 },
            { key: "hamburgerBarWidth", label: "Bar width", type: "number" as const, min: 8, max: 80 },
            { key: "hamburgerBarHeight", label: "Bar height", type: "number" as const, min: 1, max: 12 },
            { key: "hamburgerGap", label: "Bar gap", type: "number" as const, min: 0, max: 24 },
            { key: "hamburgerBorderRadius", label: "Bar radius", type: "number" as const, min: 0, max: 999 },
            { key: "hamburgerX", label: "X", type: "number" as const, min: 0, max: 500 },
            { key: "hamburgerY", label: "Y", type: "number" as const, min: 0, max: 200 },
          ]
        : selectedSubTarget.kind === "menu"
        ? [
            { key: "mobileMenuAnchor", label: "Anchor", type: "select" as const, options: [
              { label: "Stretch", value: "stretch" },
              { label: "Left", value: "left" },
              { label: "Center", value: "center" },
              { label: "Right", value: "right" },
            ] },
            { key: "mobileMenuBg", label: "Background", type: "color" as const },
            { key: "mobileMenuBorderColor", label: "Border color", type: "color" as const },
            { key: "mobileMenuBorderWidth", label: "Border width", type: "number" as const, min: 0, max: 12 },
            { key: "mobileMenuBorderRadius", label: "Radius", type: "number" as const, min: 0, max: 999 },
            { key: "mobileMenuWidth", label: "Width", type: "number" as const, min: 160, max: 480 },
            { key: "mobileMenuX", label: "X", type: "number" as const, min: 0, max: 500 },
            { key: "mobileMenuY", label: "Y", type: "number" as const, min: 0, max: 800 },
            { key: "mobileMenuPaddingX", label: "Padding X", type: "number" as const, min: 0, max: 80 },
            { key: "mobileMenuPaddingY", label: "Padding Y", type: "number" as const, min: 0, max: 80 },
            { key: "mobileMenuGap", label: "Item gap", type: "number" as const, min: 0, max: 40 },
            { key: "mobileMenuDirection", label: "Content order", type: "select" as const, options: [
              { label: "Normal", value: "column" },
              { label: "Reverse", value: "column-reverse" },
            ] },
            { key: "mobileMenuLinkJustify", label: "Link align", type: "select" as const, options: [
              { label: "Start", value: "start" },
              { label: "Center", value: "center" },
              { label: "End", value: "end" },
            ] },
            { key: "mobileMenuCtaPlacement", label: "CTA position", type: "select" as const, options: [
              { label: "Bottom", value: "bottom" },
              { label: "Top", value: "top" },
            ] },
            { key: "mobileMenuAnimation", label: "Animation", type: "select" as const, options: [
              { label: "Slide", value: "slide" },
              { label: "Fade", value: "fade" },
              { label: "Scale", value: "scale" },
              { label: "None", value: "none" },
            ] },
            { key: "mobileMenuTextAlign", label: "Text align", type: "select" as const, options: [
              { label: "Left", value: "left" },
              { label: "Center", value: "center" },
              { label: "Right", value: "right" },
            ] },
          ]
        : selectedSubTarget.kind === "cta"
        ? [
            { key: "ctaLabel", label: "Label", type: "text" as const },
            { key: "ctaHref", label: "Href", type: "url" as const },
            { key: "ctaBg", label: "Background", type: "color" as const },
            { key: "ctaColor", label: "Text color", type: "color" as const },
            { key: "ctaFontSize", label: "Font size", type: "number" as const, min: 10, max: 28 },
            { key: "ctaFontWeight", label: "Font weight", type: "select" as const, options: WEIGHT_OPTIONS },
            { key: "ctaBorderRadius", label: "Radius", type: "number" as const, min: 0, max: 999 },
            { key: "ctaPaddingX", label: "Padding X", type: "number" as const, min: 0, max: 60 },
            { key: "ctaPaddingY", label: "Padding Y", type: "number" as const, min: 0, max: 40 },
          ]
        : selectedLinkSlot
        ? [
            { key: selectedLinkSlot.labelKey, label: "Label", type: "text" as const },
            { key: selectedLinkSlot.hrefKey, label: "Href", type: "url" as const },
            { key: "mobileMenuTextColor", label: "Text color", type: "color" as const },
            { key: "mobileMenuLinkFontSize", label: "Font size", type: "number" as const, min: 10, max: 32 },
            { key: "mobileMenuLinkFontWeight", label: "Font weight", type: "select" as const, options: WEIGHT_OPTIONS },
            { key: "mobileMenuLinkPaddingY", label: "Padding Y", type: "number" as const, min: 0, max: 40 },
            { key: "mobileMenuTextAlign", label: "Text align", type: "select" as const, options: [
              { label: "Left", value: "left" },
              { label: "Center", value: "center" },
              { label: "Right", value: "right" },
            ] },
            { key: "mobileMenuLinkJustify", label: "Row align", type: "select" as const, options: [
              { label: "Start", value: "start" },
              { label: "Center", value: "center" },
              { label: "End", value: "end" },
            ] },
            { key: "mobileMenuDivider", label: "Divider", type: "select" as const, options: [
              { label: "Yes", value: "yes" },
              { label: "No", value: "no" },
            ] },
          ]
        : []
      : [];
  const navbarTargetTitle =
    selectedSubTarget?.kind === "hamburger"
      ? "Mobile hamburger"
      : selectedSubTarget?.kind === "menu"
      ? "Mobile dropdown"
      : selectedSubTarget?.kind === "cta"
      ? "Mobile CTA"
      : selectedSubTarget?.kind === "link" && selectedSubTarget.index !== undefined
      ? `Mobile link ${selectedSubTarget.index + 1}`
      : null;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/8 bg-white/3 p-3">
        <p className="mb-1 text-xs uppercase tracking-[0.18em] text-slate-500">Section</p>
        <p className="text-sm font-semibold text-white">{definition.label}</p>
        <button
          className={cn(
            "mt-3 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition",
            clipChildren
              ? "border-[#4d8dff]/35 bg-[#4d8dff]/12 text-white"
              : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/8",
          )}
          onClick={() =>
            onSectionChange(section.id, {
              ...section.props,
              clipChildren: !clipChildren ? true : false,
            })
          }
          type="button"
        >
          <span>Clip children</span>
          <span>{clipChildren ? "On" : "Off"}</span>
        </button>
        <div className="mt-3 flex gap-2">
          <button
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/8 disabled:opacity-30"
            disabled={idx === 0}
            onClick={() => onSectionMove(section.id, "up")}
            type="button"
          >
            Move up
          </button>
          <button
            className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300 transition hover:bg-white/8 disabled:opacity-30"
            disabled={idx === allSections.length - 1}
            onClick={() => onSectionMove(section.id, "down")}
            type="button"
          >
            Move down
          </button>
        </div>
      </div>

      {section.type === "navbar" && (
        <div className="space-y-3 rounded-2xl border border-[#4d8dff]/20 bg-[#4d8dff]/7 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8db6ff]">
                Desktop nav items
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                Add a new canvas link, then drag, duplicate, style, or connect it like any other element.
              </p>
              <p className="mt-2 text-[11px] text-slate-400">
                Desktop links: {navbarDesktopLinks} • Mobile menu slots filled: {filledMobileSlots}/{NAVBAR_LINK_SLOTS.length}
              </p>
            </div>
            <button
              className="shrink-0 rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/14 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
              onClick={() => onAddNavbarLink(section.id)}
              type="button"
            >
              Add nav link
            </button>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                Mobile top bar items
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Add real mobile-only elements to the navbar bar itself, then drag and style them like anything else on the canvas.
              </p>
              <p className="mt-2 text-[11px] text-slate-500">
                Current mobile-only bar items: {navbarMobileBarItems}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {([
                { kind: "logo", label: "Add logo" },
                { kind: "text", label: "Add text" },
                { kind: "button", label: "Add button" },
                { kind: "image", label: "Add image" },
                { kind: "shape", label: "Add shape" },
              ] as const).map((item) => (
                <button
                  key={item.kind}
                  className="rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                  onClick={() => onAddNavbarMobileItem(section.id, item.kind)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-3">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                  Mobile navbar preview
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Click the hamburger here to preview the live mobile menu while editing its colors, links, and CTA below.
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-300">
                390px
              </span>
            </div>
            <div className="overflow-hidden rounded-[22px] border border-white/10 bg-slate-950 shadow-[0_20px_60px_rgba(15,23,42,0.35)]">
              <div className="mx-auto w-[390px] max-w-full bg-slate-950">
                <NavbarSection {...props} viewport="mobile" />
              </div>
            </div>
          </div>
        </div>
      )}

      {section.type === "navbar" && selectedSubTarget && navbarTargetFields.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-[#4d8dff]/28 bg-[#4d8dff]/8 p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8db6ff]">
              {navbarTargetTitle}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Inspector controls for the currently selected mobile navbar part.
            </p>
          </div>
          <InspectorFields
            fields={navbarTargetFields}
            values={props}
            onChange={(key, value) =>
              onSectionChange(section.id, { ...section.props, [key]: value })
            }
          />
        </div>
      )}

      {section.type === "hero" && (
        <div className="space-y-3 rounded-2xl border border-[#4d8dff]/20 bg-[#4d8dff]/7 p-3">
          <div className="mb-1 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8db6ff]">
                Hero builder
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                Build the hero from real canvas layers, then tune the selected viewport without breaking the others.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-300">
              {activeViewport}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Elements: {heroElements.length} | Text {heroElementCounts.text} | Buttons {heroElementCounts.button} | Images {heroElementCounts.image} | Shapes {heroElementCounts.shape}
          </p>
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
              Starter layouts
            </p>
            <p className="mt-1 text-[11px] leading-5 text-slate-400">
              Add editable hero compositions as layers, then reshape each viewport from the canvas.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {HERO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  className="rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                  onClick={() => onSeedHero(section.id, preset.id)}
                  type="button"
                >
                  {heroElements.length === 0 ? "Seed" : "Add"} {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-3">
            <p className="text-[11px] leading-5 text-slate-400">
              Select hero layers in the canvas to edit position, size, visibility, and styling for <span className="font-semibold text-slate-200">{activeViewport}</span>.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {([
                { kind: "text", label: "Add text" },
                { kind: "button", label: "Add button" },
                { kind: "image", label: "Add image" },
                { kind: "shape", label: "Add shape" },
              ] as const).map((item) => (
                <button
                  key={item.kind}
                  className="rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                  onClick={() => onAddHeroItem(section.id, item.kind)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {heroElements.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#4d8dff]/35 bg-[#0b1220] p-3">
              <p className="text-xs leading-5 text-slate-300">
                This hero is empty. Seed a polished starter layout, then move, resize, restyle, or remove every layer.
              </p>
              <button
                className="mt-3 rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                onClick={() => onSeedHero(section.id, "split")}
                type="button"
              >
                Seed starter hero
              </button>
            </div>
          )}
        </div>
      )}

      {section.type !== "navbar" && section.type !== "hero" && (
        <div className="space-y-3 rounded-2xl border border-[#4d8dff]/20 bg-[#4d8dff]/7 p-3">
          <div className="mb-1 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8db6ff]">
                Editable section
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                This section is built from real canvas layers. Select a layer to edit text, style, links, size, and viewport placement.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-300">
              {activeViewport}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Elements: {editableSectionElements.length} | Text {editableSectionElementCounts.text} | Buttons {editableSectionElementCounts.button} | Images {editableSectionElementCounts.image} | Shapes {editableSectionElementCounts.shape}
          </p>
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-3">
            <p className="text-[11px] leading-5 text-slate-400">
              Add more layers directly inside this section, then drag and tune them for <span className="font-semibold text-slate-200">{activeViewport}</span>.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {([
                { kind: "text", label: "Add text" },
                { kind: "button", label: "Add button" },
                { kind: "image", label: "Add image" },
                { kind: "shape", label: "Add shape" },
              ] as const).map((item) => (
                <button
                  key={item.kind}
                  className="rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                  onClick={() => onAddSectionItem(section.id, item.kind)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {editableSectionElements.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#4d8dff]/35 bg-[#0b1220] p-3">
              <p className="text-xs leading-5 text-slate-300">
                This section is empty. Add starter layers, then edit or delete anything you do not need.
              </p>
              <button
                className="mt-3 rounded-xl border border-[#4d8dff]/35 bg-[#4d8dff]/12 px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#4d8dff]/22"
                onClick={() => onSeedSection(section.id)}
                type="button"
              >
                Add starter layers
              </button>
            </div>
          )}
        </div>
      )}

      {section.type === "hero" ? (
        <InspectorFields
          fields={[
            // ── Background ──────────────────────────────────────────────────
            { key: "_div_bg", label: "Background", type: "divider" },
            { key: "bgType", label: "Type", type: "select", options: [
              { label: "Solid color", value: "solid" },
              { label: "Gradient", value: "gradient" },
              { label: "Image", value: "image" },
            ] },
            { key: "bgColor", label: "Solid color", type: "color" },
            { key: "bgImageUrl", label: "Background Image", type: "imageUpload" },
            { key: "bgImageFit", label: "Image fit", type: "select", options: [
              { label: "Cover", value: "cover" },
              { label: "Contain", value: "contain" },
            ] },
            { key: "bgImagePosition", label: "Image position", type: "text", placeholder: "center" },
            // ── Gradient builder ────────────────────────────────────────────
            { key: "_div_grad", label: "Gradient Builder", type: "divider" },
            { key: "gradientFrom", label: "From color", type: "color" },
            { key: "gradientTo", label: "To color", type: "color" },
            { key: "gradientAngle", label: "Angle (°)", type: "number", min: 0, max: 360 },
            { key: "bgGradient", label: "Raw gradient CSS", type: "text", placeholder: "linear-gradient(…)" },
            // ── Overlay ─────────────────────────────────────────────────────
            { key: "_div_overlay", label: "Overlay", type: "divider" },
            { key: "overlayColor", label: "Color", type: "color" },
            { key: "overlayOpacity", label: "Opacity", type: "number", min: 0, max: 1, step: 0.05 },
            // ── Shape ───────────────────────────────────────────────────────
            { key: "_div_shape", label: "Shape", type: "divider" },
            { key: "clipShape", label: "Clip shape", type: "select", options: [
              { label: "Rectangle (none)", value: "none" },
              { label: "Diagonal → right", value: "diagonal-right" },
              { label: "Diagonal → left", value: "diagonal-left" },
              { label: "Arrow down", value: "arrow-down" },
              { label: "Chevron up", value: "chevron-up" },
              { label: "Trapezoid", value: "trapezoid" },
            ] },
            { key: "clipDepth", label: "Clip depth (px)", type: "number", min: 0, max: 300 },
            { key: "borderRadius", label: "Bottom radius (px)", type: "number", min: 0, max: 300 },
            // ── Size & Spacing ───────────────────────────────────────────────
            { key: "_div_size", label: "Size & Spacing", type: "divider" },
            { key: "minHeight", label: "Desktop height (px)", type: "number", min: 0, max: 1600 },
            { key: "tabletMinHeight", label: "Tablet height (px)", type: "number", min: 0, max: 1600 },
            { key: "mobileMinHeight", label: "Mobile height (px)", type: "number", min: 0, max: 2000 },
            { key: "paddingTop", label: "Padding top (px)", type: "number", min: 0, max: 500 },
            { key: "paddingBottom", label: "Padding bottom (px)", type: "number", min: 0, max: 500 },
          ]}
          values={props}
          onChange={(key, value) => {
            const newProps: Record<string, unknown> = { ...section.props, [key]: value };
            // Auto-rebuild bgGradient when builder fields change
            if (key === "gradientFrom" || key === "gradientTo" || key === "gradientAngle") {
              const from = String(key === "gradientFrom" ? value : (newProps.gradientFrom ?? "#020617"));
              const to = String(key === "gradientTo" ? value : (newProps.gradientTo ?? "#1e3a5f"));
              const angle = Number(key === "gradientAngle" ? value : (newProps.gradientAngle ?? 135));
              newProps.bgGradient = `linear-gradient(${angle}deg, ${from} 0%, ${to} 100%)`;
            }
            onSectionChange(section.id, newProps);
          }}
        />
      ) : (
        <InspectorFields
          fields={definition.inspectorFields}
          values={props}
          onChange={(key, value) => onSectionChange(section.id, { ...section.props, [key]: value })}
        />
      )}

      {section.type === "navbar" && onSyncNavbar && (
        <button
          className="w-full rounded-2xl border border-sky-400/20 bg-sky-500/8 px-4 py-2.5 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/14"
          onClick={() => onSyncNavbar(section.props)}
          title="Copy this navbar's settings to every other page that has a navbar section"
          type="button"
        >
          Apply navbar to all pages
        </button>
      )}

      <button
        className="w-full rounded-2xl border border-rose-400/20 bg-rose-500/8 px-4 py-2.5 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/14"
        onClick={() => onSectionDelete(section.id)}
        type="button"
      >
        Delete section
      </button>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function AdminApp({ initialPages, initialWorkspace }: AdminAppProps) {
  const router = useRouter();
  const viewportRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<InteractionState>(null);
  const skipInitialWorkspaceSyncRef = useRef(true);
  const loadingPageSourcesRef = useRef<Record<string, boolean>>({});
  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pageContentRequestIdsRef = useRef<Record<string, number>>({});
  // Per-page undo/redo stacks (not state — avoids render on every history push)
  const pageHistoriesRef = useRef<Record<string, { past: CanvasPageSource[]; future: CanvasPageSource[] }>>({});
  // Snapshot taken at the start of a drag/resize so we can push it to history on commit
  const preInteractionRef = useRef<Record<string, CanvasPageSource>>({});
  // Copy/paste clipboard
  const clipboardRef = useRef<ClipboardPayload | null>(null);
  // Mirrors pageSources so history callbacks can read current values without stale closures
  const pageSourcesRef = useRef<Record<string, CanvasPageSource>>({});

  const [pages, setPages] = useState<PageSummary[]>(sortPages(initialPages));
  const [workspace, setWorkspace] = useState<EditorWorkspaceDocument>(initialWorkspace);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(
    initialWorkspace.pageOrder[0] ?? initialPages[0]?.id ?? null,
  );
  const [leftPanelTab, setLeftPanelTab] = useState<EditorLeftPanelTab>("pages");
  const [activeTool, setActiveTool] = useState<EditorCanvasTool>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [slugDraft, setSlugDraft] = useState("");
  const [customCssDraft, setCustomCssDraft] = useState("");
  const [customJsDraft, setCustomJsDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [workspaceSyncState, setWorkspaceSyncState] = useState<"saved" | "saving" | "error">("saved");
  const [pageContentSyncState, setPageContentSyncState] = useState<Record<string, PageContentSyncState>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [viewportSize, setViewportSize] = useState<ViewportSize>({ width: 1600, height: 900 });

  // Page source state
  const [pageSources, setPageSources] = useState<Record<string, CanvasPageSource>>({});
  const [selectedElementId, _setSelectedElementId] = useState<string | null>(null);
  const [extraSelectedIds, setExtraSelectedIds] = useState<string[]>([]);
  // Wrapping setter clears multi-selection on any single-select action
  function setSelectedElementId(id: string | null) {
    _setSelectedElementId(id);
    setExtraSelectedIds([]);
  }
  const selectedIds = selectedElementId
    ? [selectedElementId, ...extraSelectedIds.filter((x) => x !== selectedElementId)]
    : [];
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [selectedSectionSubTarget, setSelectedSectionSubTarget] =
    useState<SectionSubTarget>(null);
  const [collapsedLayerSections, setCollapsedLayerSections] = useState<Record<string, boolean>>({});
  const [layerDrag, setLayerDrag] = useState<LayerDragState>(null);
  const [layerDropTarget, setLayerDropTarget] = useState<LayerDropTarget>(null);

  // Section library
  const [sectionLibraryOpen, setSectionLibraryOpen] = useState(false);
  const [sectionInsertPosition, setSectionInsertPosition] = useState<"above" | "below" | "end">("end");
  const [isLeftPanelCollapsed, setIsLeftPanelCollapsed] = useState(false);
  const [isInspectorCollapsed, setIsInspectorCollapsed] = useState(false);
  const [isToolbarCollapsed, setIsToolbarCollapsed] = useState(false);

  const effectiveTool = spacePanning ? "hand" : activeTool;

  const pagesById = useMemo(() => new Map(pages.map((p) => [p.id, p])), [pages]);
  const selectedPage = selectedPageId ? pagesById.get(selectedPageId) ?? null : null;

  const frameIds = useMemo(() => {
    return [...workspace.pageOrder]
      .filter((pid) => pagesById.has(pid) && workspace.frames[pid])
      .sort((l, r) => workspace.frames[l].zIndex - workspace.frames[r].zIndex);
  }, [pagesById, workspace.frames, workspace.pageOrder]);

  // Current page source (v3)
  const currentSource: CanvasPageSource | null = selectedPageId
    ? pageSources[selectedPageId] ?? null
    : null;
  const currentPageContentState = selectedPageId
    ? pageContentSyncState[selectedPageId] ?? "saved"
    : "saved";
  const selectedFrameViewport: FrameViewportPreset = selectedPageId
    ? workspace.frames[selectedPageId]?.viewport ?? "desktop"
    : "desktop";
  const selectedFrameRenderWidth = getFrameWidthForViewport(selectedFrameViewport);

  const selectedElement = selectedElementId && currentSource
    ? currentSource.elements.find((el) => el.id === selectedElementId) ?? null
    : null;

  const selectedSection = selectedSectionId && currentSource
    ? currentSource.sections.find((s) => s.id === selectedSectionId) ?? null
    : null;

  // Load page sources for all frames so the workspace behaves like a real canvas.
  useEffect(() => {
    const missingPageIds = pages
      .map((page) => page.id)
      .filter(
        (pageId) =>
          !pageSources[pageId] && !loadingPageSourcesRef.current[pageId],
      );

    if (!missingPageIds.length) {
      return;
    }

    missingPageIds.forEach((pageId) => {
      loadingPageSourcesRef.current[pageId] = true;

      fetch(`/api/admin/pages/${pageId}`, { credentials: "same-origin" })
        .then((response) => response.json())
        .then((data: { page?: PageDocument }) => {
          const page = data.page;

          if (!page) {
            return;
          }

          const upgradedSource = toV3Source(page.source);
          const normalized = ensureSectionSeedElements(upgradedSource, DEFAULT_FRAME_WIDTH);
          const shouldPersistNormalizedSource =
            page.source.version !== 3 || normalized.changed;

          setPageSources((prev) => ({
            ...prev,
            [pageId]: normalized.source,
          }));

          setPageContentSyncState((prev) => ({
            ...prev,
            [pageId]: shouldPersistNormalizedSource ? "saving" : "saved",
          }));

          if (!shouldPersistNormalizedSource) {
            return;
          }

          const requestId = (pageContentRequestIdsRef.current[pageId] ?? 0) + 1;
          pageContentRequestIdsRef.current[pageId] = requestId;

          void fetch(`/api/admin/pages/${pageId}/content`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ source: normalized.source }),
          })
            .then((response) => {
              if (!response.ok) {
                throw new Error("Could not save normalized page content.");
              }

              if (pageContentRequestIdsRef.current[pageId] !== requestId) {
                return;
              }

              setPageContentSyncState((prev) => ({
                ...prev,
                [pageId]: "saved",
              }));
            })
            .catch(() => {
              if (pageContentRequestIdsRef.current[pageId] !== requestId) {
                return;
              }

              setPageContentSyncState((prev) => ({
                ...prev,
                [pageId]: "error",
              }));
            });
        })
        .catch(() => undefined)
        .finally(() => {
          delete loadingPageSourcesRef.current[pageId];
        });
    });
  }, [pageSources, pages, workspace.frames]);

  // ─── Sync page title/slug draft ──────────────────────────────────────────────
  useEffect(() => {
    if (!selectedPage) { setTitleDraft(""); setSlugDraft(""); return; }
    setTitleDraft(selectedPage.title);
    setSlugDraft(selectedPage.slug);
  }, [selectedPage]);

  const savedCustomCss = (currentSource && "customCss" in currentSource) ? (currentSource.customCss ?? "") : "";
  const savedCustomJs  = (currentSource && "customJs"  in currentSource) ? (currentSource.customJs  ?? "") : "";
  useEffect(() => {
    setCustomCssDraft(savedCustomCss);
    setCustomJsDraft(savedCustomJs);
  }, [selectedPageId, savedCustomCss, savedCustomJs]);

  // ─── Viewport resize ─────────────────────────────────────────────────────────
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setViewportSize({ width: rect.width, height: rect.height });
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // ─── Space pan shortcut ──────────────────────────────────────────────────────
  useEffect(() => {
    function down(e: KeyboardEvent) {
      if (e.code === "Space" && !isTypingTarget(e.target)) { e.preventDefault(); setSpacePanning(true); }
      // Tool shortcuts — skip when typing
      if (isTypingTarget(e.target)) return;

      const ctrl = e.ctrlKey || e.metaKey;

      // ── Undo / Redo ──────────────────────────────────────────────────────────
      if (ctrl && !e.shiftKey && e.key === "z") {
        e.preventDefault();
        if (selectedPageId) undo(selectedPageId);
        return;
      }
      if (ctrl && ((e.shiftKey && e.key === "z") || (!e.shiftKey && e.key === "y"))) {
        e.preventDefault();
        if (selectedPageId) redo(selectedPageId);
        return;
      }

      // ── Copy / Paste ─────────────────────────────────────────────────────────
      if (ctrl && e.key === "c" && selectedPageId) {
        copySelection();
        return;
      }
      if (ctrl && e.key === "x" && selectedPageId) {
        cutSelection();
        return;
      }
      if (ctrl && e.key === "v" && selectedPageId) {
        pasteClipboard();
        return;
      }
      if (ctrl && e.key === "d" && selectedPageId && selectedElementId) {
        e.preventDefault();
        duplicateElement(selectedElementId);
        return;
      }
      if (ctrl && e.key === "a" && selectedPageId) {
        e.preventDefault();
        handleSelectAll();
        return;
      }

      // ── Arrow nudge ──────────────────────────────────────────────────────────
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) && selectedElementId && selectedPageId) {
        e.preventDefault();
        const delta = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -delta : e.key === "ArrowRight" ? delta : 0;
        const dy = e.key === "ArrowUp" ? -delta : e.key === "ArrowDown" ? delta : 0;
        const source = pageSourcesRef.current[selectedPageId];
        const el = source?.elements.find((el) => el.id === selectedElementId);
        if (el && !el.locked) {
          const viewport = workspace.frames[selectedPageId]?.viewport ?? "desktop";
          const frameW = getFrameWidthForViewport(viewport);
          const nextX = (el.responsive?.[viewport]?.x ?? el.x) + dx;
          const nextY = (el.responsive?.[viewport]?.y ?? el.y) + dy;
          let updates: Partial<FreeElement> = patchViewportOverride(el, viewport, {
            x: nextX,
            y: nextY,
          });
          if (el.sectionId && (el.responsive?.[viewport]?.xPct !== undefined || el.xPct !== undefined)) {
            updates = patchViewportOverride(el, viewport, {
              x: nextX,
              y: nextY,
              xPct: nextX / frameW,
            });
          }
          handleElementChange(selectedPageId, selectedElementId, updates);
        }
        return;
      }

      // ── Tool shortcuts ───────────────────────────────────────────────────────
      if (e.key === "v" || e.key === "V") setActiveTool("select");
      if (e.key === "h" || e.key === "H") setActiveTool("hand");
      if (e.key === "r" || e.key === "R") setActiveTool("rectangle");
      if (e.key === "p" || e.key === "P") setActiveTool("vector");
      if (e.key === "t" || e.key === "T") setActiveTool("text");
      if (e.key === "i" || e.key === "I") setActiveTool("image");
      if (e.key === "b" || e.key === "B") setActiveTool("button");
      if (e.key === "=" || e.key === "+") { e.preventDefault(); zoomBy(1.2); }
      if (e.key === "-") { e.preventDefault(); zoomBy(1 / 1.2); }
      if (e.key === "0") { e.preventDefault(); fitAllPages(); }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedElementId) {
          deleteSelectedElement();
          return;
        }
        if (selectedSectionId) {
          handleSectionDelete(selectedSectionId);
          return;
        }
      }
    }
    function up(e: KeyboardEvent) { if (e.code === "Space") setSpacePanning(false); }
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [selectedElementId, selectedPageId, viewportSize.width, viewportSize.height, workspace.camera.zoom, workspace.frames]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Workspace auto-save ─────────────────────────────────────────────────────
  useEffect(() => {
    if (skipInitialWorkspaceSyncRef.current) { skipInitialWorkspaceSyncRef.current = false; return; }
    const timer = window.setTimeout(async () => {
      setWorkspaceSyncState("saving");
      try {
        const r = await fetch("/api/admin/editor/workspace", {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          credentials: "same-origin", body: JSON.stringify({ workspace }),
        });
        if (!r.ok) throw new Error();
        setWorkspaceSyncState("saved");
      } catch { setWorkspaceSyncState("error"); }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [workspace]);

  // ─── Notice auto-dismiss ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice((c) => (c === notice ? null : c)), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  // ─── Keep pageSourcesRef in sync (avoids stale closures in history callbacks) ─
  useEffect(() => { pageSourcesRef.current = pageSources; }, [pageSources]);

  // ─── Page source save ─────────────────────────────────────────────────────────
  const scheduleSourceSave = useCallback((pageId: string, source: CanvasPageSource) => {
    if (saveTimers.current[pageId]) clearTimeout(saveTimers.current[pageId]);
    const requestId = (pageContentRequestIdsRef.current[pageId] ?? 0) + 1;
    pageContentRequestIdsRef.current[pageId] = requestId;
    setPageContentSyncState((prev) => ({ ...prev, [pageId]: "saving" }));
    saveTimers.current[pageId] = setTimeout(async () => {
      try {
        const response = await fetch(`/api/admin/pages/${pageId}/content`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          credentials: "same-origin", body: JSON.stringify({ source }),
        });
        if (!response.ok) throw new Error("Could not save page content.");
        if (pageContentRequestIdsRef.current[pageId] !== requestId) return;
        setPageContentSyncState((prev) => ({ ...prev, [pageId]: "saved" }));
      } catch {
        if (pageContentRequestIdsRef.current[pageId] !== requestId) return;
        setPageContentSyncState((prev) => ({ ...prev, [pageId]: "error" }));
      }
    }, 800);
  }, []);

  const updatePageSource = useCallback((
    pageId: string,
    updater: (s: CanvasPageSource) => CanvasPageSource,
    opts: { skipHistory?: boolean } = {},
  ) => {
    setPageSources((prev) => {
      const current = prev[pageId];
      if (!current) return prev;
      if (!opts.skipHistory) {
        const hist = pageHistoriesRef.current[pageId] ?? { past: [], future: [] };
        pageHistoriesRef.current[pageId] = {
          past: [...hist.past.slice(-49), current],
          future: [],
        };
      }
      const next = updater(current);
      scheduleSourceSave(pageId, next);
      return { ...prev, [pageId]: next };
    });
  }, [scheduleSourceSave]);

  // ─── Undo / Redo ─────────────────────────────────────────────────────────────
  const undo = useCallback((pageId: string) => {
    const hist = pageHistoriesRef.current[pageId];
    if (!hist?.past.length) return;
    const current = pageSourcesRef.current[pageId];
    if (!current) return;
    const prev = hist.past[hist.past.length - 1];
    pageHistoriesRef.current[pageId] = {
      past: hist.past.slice(0, -1),
      future: [current, ...hist.future],
    };
    setPageSources((s) => ({ ...s, [pageId]: prev }));
    scheduleSourceSave(pageId, prev);
  }, [scheduleSourceSave]);

  const redo = useCallback((pageId: string) => {
    const hist = pageHistoriesRef.current[pageId];
    if (!hist?.future.length) return;
    const current = pageSourcesRef.current[pageId];
    if (!current) return;
    const next = hist.future[0];
    pageHistoriesRef.current[pageId] = {
      past: [...hist.past, current],
      future: hist.future.slice(1),
    };
    setPageSources((s) => ({ ...s, [pageId]: next }));
    scheduleSourceSave(pageId, next);
  }, [scheduleSourceSave]);

  // ─── Pre-interaction snapshot helpers (for drag/resize history granularity) ──
  const handleElementDragStart = useCallback((pageId: string) => {
    const current = pageSourcesRef.current[pageId];
    if (current) preInteractionRef.current[pageId] = current;
  }, []);

  const handleElementDragCommit = useCallback((pageId: string) => {
    const before = preInteractionRef.current[pageId];
    if (!before) return;
    const hist = pageHistoriesRef.current[pageId] ?? { past: [], future: [] };
    pageHistoriesRef.current[pageId] = {
      past: [...hist.past.slice(-49), before],
      future: [],
    };
    delete preInteractionRef.current[pageId];
  }, []);

  // ─── Element operations ──────────────────────────────────────────────────────
  function handleElementSelect(elementId: string | null) {
    setSelectedElementId(elementId);
    if (elementId) {
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleElementToggleSelect(id: string) {
    if (id === selectedElementId) {
      // Deselect primary — promote first extra or clear all
      if (extraSelectedIds.length > 0) {
        _setSelectedElementId(extraSelectedIds[0]);
        setExtraSelectedIds(extraSelectedIds.slice(1));
      } else {
        _setSelectedElementId(null);
        setExtraSelectedIds([]);
      }
    } else {
      setExtraSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
      );
    }
  }

  function handleSelectAll() {
    if (!currentSource || !selectedPageId) return;
    const els = currentSource.elements.filter((el) => !el.locked);
    if (els.length === 0) return;
    _setSelectedElementId(els[els.length - 1].id);
    setExtraSelectedIds(els.slice(0, -1).map((e) => e.id));
    setSelectedSectionId(null);
    setSelectedSectionSubTarget(null);
  }

  function handleSectionSelect(sectionId: string | null) {
    setSelectedSectionId(sectionId);
    if (sectionId) {
      setSelectedElementId(null);
    } else {
      setSelectedSectionSubTarget(null);
    }
  }

  function handleSectionSubTargetSelect(
    sectionId: string,
    target: SectionSubTarget,
  ) {
    setSelectedSectionId(sectionId);
    setSelectedElementId(null);
    setSelectedSectionSubTarget(target);
  }

  const handleElementChange = useCallback((
    pageId: string,
    elementId: string,
    updates: Partial<FreeElement>,
    opts: { skipHistory?: boolean } = {},
  ) => {
    updatePageSource(pageId, (s) => ({
      ...s,
      elements: s.elements.map((el) =>
        el.id === elementId ? { ...el, ...updates } as FreeElement : el,
      ),
    }), opts);
  }, [updatePageSource]);

  const handleElementCreate = useCallback((pageId: string, element: FreeElement) => {
    updatePageSource(pageId, (s) => ({
      ...s,
      elements: [
        ...s.elements,
        { ...element, zIndex: Math.max(0, ...s.elements.map((e) => e.zIndex)) + 1 },
      ],
    }));
    // Switch back to select after drawing
    setActiveTool("select");
  }, [updatePageSource]);

  const handleSectionPropsPatch = useCallback((
    pageId: string,
    sectionId: string,
    updates: Record<string, unknown>,
    opts: { skipHistory?: boolean } = {},
  ) => {
    updatePageSource(pageId, (s) => ({
      ...s,
      sections: s.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, props: { ...sec.props, ...updates } }
          : sec,
      ),
    }), opts);
  }, [updatePageSource]);

  function deleteSelectedElement() {
    if (!selectedPageId || !selectedElementId) return;
    const source = pageSourcesRef.current[selectedPageId];
    const element = source?.elements.find((el) => el.id === selectedElementId);
    if (element?.locked) {
      setNotice({ kind: "error", message: "Unlock the layer before deleting it." });
      return;
    }
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      elements: s.elements.filter((el) => el.id !== selectedElementId),
    }));
    setSelectedElementId(null);
  }

  function deleteElementById(elementId: string) {
    if (!selectedPageId) return;
    const source = pageSourcesRef.current[selectedPageId];
    const element = source?.elements.find((el) => el.id === elementId);
    if (element?.locked) {
      setNotice({ kind: "error", message: "Unlock the layer before deleting it." });
      return;
    }
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      elements: s.elements.filter((el) => el.id !== elementId),
    }));
    if (selectedElementId === elementId) setSelectedElementId(null);
  }

  // ─── Multi-select alignment ──────────────────────────────────────────────────

  type AlignDirection = "left" | "center-h" | "right" | "top" | "middle-v" | "bottom";

  function alignSelectedElements(direction: AlignDirection) {
    if (!selectedPageId || !currentSource || selectedIds.length < 2) return;
    const fw = selectedFrameRenderWidth;
    const vp = selectedFrameViewport;
    const els = currentSource.elements.filter((e) => selectedIds.includes(e.id));
    const frames = els.map((el) => ({ el, ...resolveElementFrame(el, vp, fw) }));
    const minX = Math.min(...frames.map((f) => f.x));
    const maxX = Math.max(...frames.map((f) => f.x + f.width));
    const minY = Math.min(...frames.map((f) => f.y));
    const maxY = Math.max(...frames.map((f) => f.y + f.height));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    frames.forEach(({ el, x, y, width, height }) => {
      let nx = x, ny = y;
      if (direction === "left")     nx = minX;
      if (direction === "center-h") nx = cx - width / 2;
      if (direction === "right")    nx = maxX - width;
      if (direction === "top")      ny = minY;
      if (direction === "middle-v") ny = cy - height / 2;
      if (direction === "bottom")   ny = maxY - height;
      if (nx === x && ny === y) return;
      const patch = el.sectionId
        ? { x: nx, y: ny, xPct: nx / fw }
        : { x: nx, y: ny };
      handleElementChange(selectedPageId!, el.id, patchViewportOverride(el, vp, patch));
    });
  }

  function distributeSelectedElements(axis: "horizontal" | "vertical") {
    if (!selectedPageId || !currentSource || selectedIds.length < 3) return;
    const fw = selectedFrameRenderWidth;
    const vp = selectedFrameViewport;
    const els = currentSource.elements.filter((e) => selectedIds.includes(e.id));
    const frames = els.map((el) => ({ el, ...resolveElementFrame(el, vp, fw) }));
    if (axis === "horizontal") {
      frames.sort((a, b) => a.x - b.x);
      const span = frames[frames.length - 1].x + frames[frames.length - 1].width - frames[0].x;
      const total = frames.reduce((s, f) => s + f.width, 0);
      const gap = (span - total) / (frames.length - 1);
      let cx = frames[0].x;
      frames.forEach(({ el, width }) => {
        const patch = el.sectionId ? { x: cx, xPct: cx / fw } : { x: cx };
        handleElementChange(selectedPageId!, el.id, patchViewportOverride(el, vp, patch));
        cx += width + gap;
      });
    } else {
      frames.sort((a, b) => a.y - b.y);
      const span = frames[frames.length - 1].y + frames[frames.length - 1].height - frames[0].y;
      const total = frames.reduce((s, f) => s + f.height, 0);
      const gap = (span - total) / (frames.length - 1);
      let cy = frames[0].y;
      frames.forEach(({ el, height }) => {
        handleElementChange(selectedPageId!, el.id, patchViewportOverride(el, vp, { y: cy }));
        cy += height + gap;
      });
    }
  }

  function duplicateElement(elementId: string) {
    if (!selectedPageId) return;
    const source = pageSourcesRef.current[selectedPageId];
    const template = source?.elements.find((el) => el.id === elementId);
    if (!template) return;
    const frameW = getFrameWidthForViewport(workspace.frames[selectedPageId]?.viewport ?? "desktop");
    const clone: FreeElement = {
      ...template,
      id: crypto.randomUUID(),
      name: `${template.name} copy`,
      locked: false,
      x: template.x + 20,
      y: template.y + 20,
      ...(template.xPct !== undefined ? { xPct: template.xPct + 20 / frameW } : {}),
    };
    handleElementCreate(selectedPageId, clone);
    setSelectedElementId(clone.id);
    setSelectedSectionId(null);
    setSelectedSectionSubTarget(null);
  }

  function toggleElementLock(elementId: string) {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      elements: s.elements.map((el) =>
        el.id === elementId ? { ...el, locked: !el.locked } as FreeElement : el,
      ),
    }));
  }

  function toggleElementVisibility(elementId: string) {
    if (!selectedPageId) return;
    const viewport = workspace.frames[selectedPageId]?.viewport ?? "desktop";
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      elements: s.elements.map((el) => {
        if (el.id !== elementId) return el;
        const current = el.responsive?.[viewport]?.visible;
        const fallbackHidden =
          viewport === "mobile"
            ? el.mobile?.visible === false
            : viewport === "desktop"
            ? el.desktop?.visible === false
            : false;
        const isVisible = current !== undefined ? current !== false : !fallbackHidden;
        return {
          ...el,
          ...patchViewportOverride(el, viewport, { visible: !isVisible }),
        } as FreeElement;
      }),
    }));
  }

  function moveElementLayer(elementId: string, dir: "up" | "down") {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => {
      const element = s.elements.find((el) => el.id === elementId);
      if (!element) return s;
      const siblings = s.elements
        .filter((el) => el.sectionId === element.sectionId)
        .sort((a, b) => a.zIndex - b.zIndex);
      const idx = siblings.findIndex((el) => el.id === elementId);
      const swapIdx = dir === "up" ? idx + 1 : idx - 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return s;
      const target = siblings[swapIdx];

      return {
        ...s,
        elements: s.elements.map((el) => {
          if (el.id === element.id) return { ...el, zIndex: target.zIndex } as FreeElement;
          if (el.id === target.id) return { ...el, zIndex: element.zIndex } as FreeElement;
          return el;
        }),
      };
    });
  }

  function getLayerDropPlacement(event: React.DragEvent<HTMLElement>): LayerDropPlacement {
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientY < rect.top + rect.height / 2 ? "above" : "below";
  }

  function readDraggedElementId(event: React.DragEvent<HTMLElement>) {
    return layerDrag?.elementId || event.dataTransfer.getData("application/x-cms-layer-id");
  }

  function handleLayerDragStart(
    event: React.DragEvent<HTMLElement>,
    elementId: string,
  ) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("application/x-cms-layer-id", elementId);
    setLayerDrag({ elementId });
  }

  function handleLayerDragEnd() {
    setLayerDrag(null);
    setLayerDropTarget(null);
  }

  function normalizeElementForScope(
    element: FreeElement,
    sectionId: string | undefined,
  ): FreeElement {
    const next: FreeElement = { ...element, sectionId };
    if (sectionId) {
      return {
        ...next,
        xPct: next.xPct ?? next.x / DEFAULT_FRAME_WIDTH,
        widthPct: next.widthPct ?? next.width / DEFAULT_FRAME_WIDTH,
      } as FreeElement;
    }

    const { sectionId: _sectionId, xPct: _xPct, widthPct: _widthPct, ...pageElement } = next;
    void _sectionId;
    void _xPct;
    void _widthPct;
    return pageElement as FreeElement;
  }

  function reorderLayerRelativeToElement(
    draggedId: string,
    targetId: string,
    placement: LayerDropPlacement,
  ) {
    if (!selectedPageId || draggedId === targetId) return;

    updatePageSource(selectedPageId, (s) => {
      const dragged = s.elements.find((el) => el.id === draggedId);
      const target = s.elements.find((el) => el.id === targetId);
      if (!dragged || !target) return s;

      const targetScope = target.sectionId;
      const draggedForScope = normalizeElementForScope(dragged, targetScope);
      const visualOrder = s.elements
        .filter((el) => el.id !== draggedId && el.sectionId === targetScope)
        .sort((a, b) => b.zIndex - a.zIndex);
      const targetIndex = visualOrder.findIndex((el) => el.id === targetId);
      if (targetIndex < 0) return s;

      visualOrder.splice(
        placement === "above" ? targetIndex : targetIndex + 1,
        0,
        draggedForScope,
      );

      const zIndexById = new Map<string, number>();
      visualOrder.forEach((el, index) => {
        zIndexById.set(el.id, visualOrder.length - index);
      });

      return {
        ...s,
        elements: s.elements.map((el) => {
          if (el.id === draggedId) {
            return {
              ...draggedForScope,
              zIndex: zIndexById.get(draggedId) ?? dragged.zIndex,
            } as FreeElement;
          }
          const nextZ = zIndexById.get(el.id);
          return nextZ === undefined ? el : ({ ...el, zIndex: nextZ } as FreeElement);
        }),
      };
    });

    setSelectedElementId(draggedId);
    setSelectedSectionId(null);
    setSelectedSectionSubTarget(null);
  }

  function moveLayerToScope(elementId: string, sectionId: string | undefined) {
    if (!selectedPageId) return;

    updatePageSource(selectedPageId, (s) => {
      const dragged = s.elements.find((el) => el.id === elementId);
      if (!dragged) return s;

      const draggedForScope = normalizeElementForScope(dragged, sectionId);
      const visualOrder = [
        draggedForScope,
        ...s.elements
          .filter((el) => el.id !== elementId && el.sectionId === sectionId)
          .sort((a, b) => b.zIndex - a.zIndex),
      ];
      const zIndexById = new Map<string, number>();
      visualOrder.forEach((el, index) => {
        zIndexById.set(el.id, visualOrder.length - index);
      });

      return {
        ...s,
        elements: s.elements.map((el) => {
          if (el.id === elementId) {
            return {
              ...draggedForScope,
              zIndex: zIndexById.get(elementId) ?? dragged.zIndex,
            } as FreeElement;
          }
          const nextZ = zIndexById.get(el.id);
          return nextZ === undefined ? el : ({ ...el, zIndex: nextZ } as FreeElement);
        }),
      };
    });

    setSelectedElementId(elementId);
    setSelectedSectionId(null);
    setSelectedSectionSubTarget(null);
  }

  function handleLayerDropOnElement(
    event: React.DragEvent<HTMLElement>,
    targetId: string,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const draggedId = readDraggedElementId(event);
    if (!draggedId) return;
    reorderLayerRelativeToElement(draggedId, targetId, getLayerDropPlacement(event));
    handleLayerDragEnd();
  }

  function handleLayerDropOnSection(
    event: React.DragEvent<HTMLElement>,
    sectionId: string,
  ) {
    event.preventDefault();
    event.stopPropagation();
    const draggedId = readDraggedElementId(event);
    if (!draggedId) return;
    moveLayerToScope(draggedId, sectionId);
    setCollapsedLayerSections((current) => ({ ...current, [sectionId]: false }));
    handleLayerDragEnd();
  }

  function handleLayerDropOnPage(event: React.DragEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    const draggedId = readDraggedElementId(event);
    if (!draggedId) return;
    moveLayerToScope(draggedId, undefined);
    handleLayerDragEnd();
  }

  function copySelection() {
    if (!selectedPageId) return;
    const source = pageSourcesRef.current[selectedPageId];
    if (!source) return;

    if (selectedElementId) {
      const element = source.elements.find((el) => el.id === selectedElementId);
      if (element) clipboardRef.current = { kind: "element", element };
      return;
    }

    if (selectedSectionId) {
      const section = source.sections.find((sec) => sec.id === selectedSectionId);
      if (!section) return;
      clipboardRef.current = {
        kind: "section",
        section,
        elements: source.elements.filter((el) => el.sectionId === selectedSectionId),
      };
    }
  }

  function cutSelection() {
    copySelection();
    if (selectedElementId) {
      deleteSelectedElement();
      return;
    }
    if (selectedSectionId) {
      handleSectionDelete(selectedSectionId);
    }
  }

  function pasteClipboard() {
    if (!selectedPageId) return;
    const payload = clipboardRef.current;
    if (!payload) return;

    if (payload.kind === "element") {
      const template = payload.element;
      const frameW = workspace.frames[selectedPageId]?.width ?? DEFAULT_FRAME_WIDTH;
      const newEl: FreeElement = {
        ...template,
        id: crypto.randomUUID(),
        name: `${template.name} copy`,
        x: template.x + 20,
        y: template.y + 20,
        ...(template.xPct !== undefined ? { xPct: template.xPct + 20 / frameW } : {}),
      };
      handleElementCreate(selectedPageId, newEl);
      setSelectedElementId(newEl.id);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
      return;
    }

    const newSectionId = crypto.randomUUID();
    const newSection: PageSectionInstance = {
      ...payload.section,
      id: newSectionId,
      props: { ...payload.section.props },
    };

    updatePageSource(selectedPageId, (s) => {
      const insertAfter = selectedSectionId
        ? s.sections.findIndex((sec) => sec.id === selectedSectionId)
        : s.sections.findIndex((sec) => sec.id === payload.section.id);
      const sectionIndex = insertAfter >= 0 ? insertAfter + 1 : s.sections.length;
      const maxZ = Math.max(0, ...s.elements.map((el) => el.zIndex));
      const clonedElements = payload.elements.map((el, index) => ({
        ...el,
        id: crypto.randomUUID(),
        sectionId: newSectionId,
        name: `${el.name} copy`,
        zIndex: maxZ + index + 1,
      })) as FreeElement[];

      return {
        ...s,
        sections: [
          ...s.sections.slice(0, sectionIndex),
          newSection,
          ...s.sections.slice(sectionIndex),
        ],
        elements: [...s.elements, ...clonedElements],
      };
    });

    setSelectedSectionId(newSectionId);
    setSelectedElementId(null);
    setSelectedSectionSubTarget(null);
  }

  function toggleSectionVisibility(sectionId: string) {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      sections: s.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, props: { ...sec.props, visible: sec.props.visible === false } }
          : sec,
      ),
    }));
  }

  function toggleSectionClipChildren(sectionId: string) {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      sections: s.sections.map((sec) =>
        sec.id === sectionId
          ? {
              ...sec,
              props: {
                ...sec.props,
                clipChildren: sec.props.clipChildren === false,
              },
            }
          : sec,
      ),
    }));
  }

  function toggleLayerSectionCollapsed(sectionId: string) {
    setCollapsedLayerSections((current) => ({
      ...current,
      [sectionId]: !current[sectionId],
    }));
  }

  // ─── Section operations ──────────────────────────────────────────────────────
  function handleSectionChange(sectionId: string, props: Record<string, unknown>) {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      sections: s.sections.map((sec) =>
        sec.id === sectionId ? { ...sec, props } : sec,
      ),
    }));
  }

  async function handleSyncNavbar(props: Record<string, unknown>) {
    const confirmed = window.confirm(
      "Apply these navbar settings to all pages? This will overwrite each page's navbar configuration.",
    );
    if (!confirmed) return;
    try {
      const r = await fetch("/api/admin/pages/sync-navbar", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ props }),
      });
      if (!r.ok) throw new Error("Sync failed.");
      const data = await r.json() as {
        updatedCount?: number;
        updatedPages?: Array<{ id: string; updatedAt: string }>;
      };
      const updatedPageIds = new Set(data.updatedPages?.map((page) => page.id));
      if (data.updatedPages?.length) {
        const updatedAtByPageId = new Map(
          data.updatedPages.map((page) => [page.id, page.updatedAt]),
        );
        setPages((current) =>
          sortPages(
            current.map((page) => {
              const updatedAt = updatedAtByPageId.get(page.id);
              return updatedAt ? { ...page, updatedAt } : page;
            }),
          ),
        );
      }
      setPageSources((prev) => {
        const next = Object.fromEntries(
          Object.entries(prev).map(([pageId, source]) => [
            pageId,
            updatedPageIds.size > 0 && !updatedPageIds.has(pageId)
              ? source
              : {
                  ...source,
                  sections: source.sections.map((section) =>
                    section.type === "navbar"
                      ? { ...section, props: { ...section.props, ...props } }
                      : section,
                  ),
                },
          ]),
        ) as Record<string, CanvasPageSource>;
        pageSourcesRef.current = next;
        return next;
      });
      setNotice({ kind: "success", message: `Navbar applied to ${data.updatedCount ?? "all"} pages.` });
    } catch {
      setNotice({ kind: "error", message: "Failed to sync navbar." });
    }
  }

  function handleSectionDelete(sectionId: string) {
    if (!selectedPageId) return;
    const selectedElementInSection = currentSource?.elements.some(
      (el) => el.id === selectedElementId && el.sectionId === sectionId,
    );
    updatePageSource(selectedPageId, (s) => ({
      ...s,
      elements: s.elements.filter((el) => el.sectionId !== sectionId),
      sections: s.sections.filter((sec) => sec.id !== sectionId),
    }));
    if (selectedElementInSection) setSelectedElementId(null);
    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleSectionMove(sectionId: string, dir: "up" | "down") {
    if (!selectedPageId) return;
    updatePageSource(selectedPageId, (s) => {
      const idx = s.sections.findIndex((sec) => sec.id === sectionId);
      if (idx === -1) return s;
      const next = [...s.sections];
      const swap = dir === "up" ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= next.length) return s;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return { ...s, sections: next };
    });
  }

  function handleAddNavbarLink(sectionId: string) {
    if (!selectedPageId || !currentSource) return;

    const frameWidth = workspace.frames[selectedPageId]?.width ?? 1440;
    let createdLinkId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const section = s.sections.find((sec) => sec.id === sectionId);
      if (!section || section.type !== "navbar") return s;

      const existingDesktopLinks = s.elements.filter(
        (el) => el.sectionId === sectionId && el.type === "text" && el.name !== "Logo",
      );
      const nextLabel = `Link ${existingDesktopLinks.length + 1}`;
      const emptyMobileSlot = NAVBAR_LINK_SLOTS.find(({ labelKey }) => {
        const value = section.props[labelKey];
        return typeof value !== "string" || value.trim().length === 0;
      });
      const nextHref = emptyMobileSlot
        ? readStringProp(section.props, emptyMobileSlot.hrefKey) || "#"
        : "#";
      const newLink = createNavbarDesktopLink(
        sectionId,
        frameWidth,
        s.elements,
        nextLabel,
        nextHref,
      );
      createdLinkId = newLink.id;

      const nextProps = emptyMobileSlot
        ? {
            ...section.props,
            [emptyMobileSlot.labelKey]: nextLabel,
            [emptyMobileSlot.hrefKey]: "#",
          }
        : section.props;

      return {
        ...s,
        sections: s.sections.map((sec) =>
          sec.id === sectionId ? { ...sec, props: nextProps } : sec,
        ),
        elements: [
          ...s.elements,
          {
            ...newLink,
            zIndex: Math.max(0, ...s.elements.map((el) => el.zIndex)) + 1,
          },
        ],
      };
    });

    if (createdLinkId) {
      setSelectedElementId(createdLinkId);
      setSelectedSectionId(null);
    }
  }

  function handleAddNavbarMobileItem(
    sectionId: string,
    kind: NavbarMobileBarItemKind,
  ) {
    if (!selectedPageId) return;
    let createdElementId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const newElement = createNavbarMobileBarElement(sectionId, kind, 390);
      createdElementId = newElement.id;

      return {
        ...s,
        elements: [
          ...s.elements,
          {
            ...newElement,
            zIndex: Math.max(0, ...s.elements.map((el) => el.zIndex)) + 1,
          },
        ],
      };
    });

    if (createdElementId) {
      setSelectedElementId(createdElementId);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleSeedHero(sectionId: string, preset: HeroSeedPreset = "split") {
    if (!selectedPageId) return;
    let seededElementId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const section = s.sections.find((sec) => sec.id === sectionId);
      if (!section || section.type !== "hero") return s;
      const shellProps = buildHeroPresetShellProps(preset, section.props);
      const nextSections = s.sections.map((sec) =>
        sec.id === sectionId
          ? { ...sec, props: { ...sec.props, ...shellProps } }
          : sec,
      );

      const seeds = createHeroSeedElements(
        sectionId,
        DEFAULT_FRAME_WIDTH,
        { ...buildHeroSeedConfig(section.props), preset },
      ).map((el, index) => ({
        ...el,
        zIndex: Math.max(0, ...s.elements.map((existing) => existing.zIndex)) + index + 1,
      }));

      seededElementId = seeds[0]?.id ?? null;

      return {
        ...s,
        sections: nextSections,
        elements: [...s.elements, ...seeds],
      };
    });

    if (seededElementId) {
      setSelectedElementId(seededElementId);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleAddHeroItem(
    sectionId: string,
    kind: "text" | "button" | "image" | "shape",
  ) {
    if (!selectedPageId) return;
    let createdElementId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const existingCount = s.elements.filter((el) => el.sectionId === sectionId).length;
      const newElement = createHeroQuickAddElement(
        sectionId,
        DEFAULT_FRAME_WIDTH,
        kind,
        existingCount,
      );
      createdElementId = newElement.id;

      return {
        ...s,
        elements: [
          ...s.elements,
          {
            ...newElement,
            zIndex: Math.max(0, ...s.elements.map((el) => el.zIndex)) + 1,
          },
        ],
      };
    });

    if (createdElementId) {
      setSelectedElementId(createdElementId);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleSeedSection(sectionId: string) {
    if (!selectedPageId) return;
    let seededElementId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const section = s.sections.find((sec) => sec.id === sectionId);
      if (!section || section.type === "navbar" || section.type === "hero") return s;

      const seeds = createSectionSeedElements(section, DEFAULT_FRAME_WIDTH).map((el, index) => ({
        ...el,
        zIndex: Math.max(0, ...s.elements.map((existing) => existing.zIndex)) + index + 1,
      }));
      seededElementId = seeds[0]?.id ?? null;

      return {
        ...s,
        elements: [...s.elements, ...seeds],
      };
    });

    if (seededElementId) {
      setSelectedElementId(seededElementId);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function handleAddSectionItem(
    sectionId: string,
    kind: EditableSectionItemKind,
  ) {
    if (!selectedPageId) return;
    let createdElementId: string | null = null;

    updatePageSource(selectedPageId, (s) => {
      const section = s.sections.find((sec) => sec.id === sectionId);
      if (!section || section.type === "navbar" || section.type === "hero") return s;
      const existingCount = s.elements.filter((el) => el.sectionId === sectionId).length;
      const newElement = createEditableSectionQuickAddElement(
        sectionId,
        DEFAULT_FRAME_WIDTH,
        kind,
        existingCount,
      );
      createdElementId = newElement.id;

      return {
        ...s,
        elements: [
          ...s.elements,
          {
            ...newElement,
            zIndex: Math.max(0, ...s.elements.map((el) => el.zIndex)) + 1,
          },
        ],
      };
    });

    if (createdElementId) {
      setSelectedElementId(createdElementId);
      setSelectedSectionId(null);
      setSelectedSectionSubTarget(null);
    }
  }

  function insertSection(type: SectionTypeId, position: "above" | "below" | "end") {
    if (!selectedPageId) return;
    if (type === "navbar" && currentSource?.sections.some((existing) => existing.type === "navbar")) {
      setNotice({ kind: "error", message: "This page already has a navbar. Edit the existing one instead." });
      setSectionLibraryOpen(false);
      return;
    }
    const section = createSectionInstance(type);
    updatePageSource(selectedPageId, (s) => {
      const idx = s.sections.findIndex((sec) => sec.id === selectedSectionId);
      let nextSections: PageSectionInstance[];
      if (position === "end" || idx === -1) {
        nextSections = [...s.sections, section];
      } else if (position === "above") {
        nextSections = [...s.sections.slice(0, idx), section, ...s.sections.slice(idx)];
      } else {
        nextSections = [...s.sections.slice(0, idx + 1), section, ...s.sections.slice(idx + 1)];
      }

      const maxZ = s.elements.length > 0 ? Math.max(...s.elements.map((e) => e.zIndex)) : 0;
      const seeds = createSectionSeedElements(section, DEFAULT_FRAME_WIDTH).map((el, i) => ({
        ...el,
        zIndex: maxZ + i + 1,
      }));
      const nextElements = [...s.elements, ...seeds];

      return { ...s, sections: nextSections, elements: nextElements };
    });
    setSelectedSectionId(section.id);
    setSectionLibraryOpen(false);
  }

  const handleFrameHeightChange = useCallback((pageId: string, height: number) => {
    setWorkspace((ws) => {
      const frame = ws.frames[pageId];
      if (!frame || Math.abs(frame.height - height) < 2) return ws;
      return { ...ws, frames: { ...ws.frames, [pageId]: { ...frame, height: Math.max(DEFAULT_FRAME_HEIGHT, height) } } };
    });
  }, []);

  // ─── Canvas interactions ──────────────────────────────────────────────────────
  function updatePageFromDocument(page: PageDocument) {
    const summary = pageToSummary(page);
    setPages((c) => upsertPage(c, summary));
    if (selectedPageId === page.id) { setTitleDraft(page.title); setSlugDraft(page.slug); }
  }

  function selectFrame(pageId: string) {
    setSelectedPageId(pageId);
    setSelectedElementId(null);
    setSelectedSectionId(null);
    setWorkspace((ws) => bringFrameToFront(ws, pageId));
  }

  function beginPan(event: React.PointerEvent<HTMLElement>) {
    interactionRef.current = {
      type: "pan", pointerId: event.pointerId,
      startClientX: event.clientX, startClientY: event.clientY,
      startCameraX: workspace.camera.x, startCameraY: workspace.camera.y,
    };
    viewportRef.current?.setPointerCapture(event.pointerId);
  }

  function beginFrameDrag(event: React.PointerEvent<HTMLElement>, pageId: string) {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target?.closest('[data-frame-action="true"]')) return;
    if (effectiveTool === "hand") { beginPan(event); return; }
    const frame = workspace.frames[pageId];
    if (!frame) return;
    setSelectedPageId(pageId);
    setWorkspace((ws) => bringFrameToFront(ws, pageId));
    interactionRef.current = {
      type: "drag-frame", frameId: pageId, pointerId: event.pointerId,
      startClientX: event.clientX, startClientY: event.clientY,
      startFrameX: frame.x, startFrameY: frame.y, zoom: workspace.camera.zoom,
    };
    viewportRef.current?.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const ia = interactionRef.current;
    if (!ia || ia.pointerId !== event.pointerId) return;
    if (ia.type === "pan") {
      setWorkspace((ws) => ({
        ...ws, camera: {
          ...ws.camera,
          x: ia.startCameraX + (event.clientX - ia.startClientX),
          y: ia.startCameraY + (event.clientY - ia.startClientY),
        },
      }));
    } else {
      const dx = (event.clientX - ia.startClientX) / ia.zoom;
      const dy = (event.clientY - ia.startClientY) / ia.zoom;
      setWorkspace((ws) => ({
        ...ws, frames: {
          ...ws.frames,
          [ia.frameId]: { ...ws.frames[ia.frameId], x: ia.startFrameX + dx, y: ia.startFrameY + dy },
        },
      }));
    }
  }

  function clearInteraction(event: React.PointerEvent<HTMLDivElement>) {
    if (interactionRef.current && viewportRef.current?.hasPointerCapture(event.pointerId)) {
      viewportRef.current.releasePointerCapture(event.pointerId);
    }
    interactionRef.current = null;
  }

  function handleCanvasPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    setSelectedPageId(null);
    setSelectedElementId(null);
    setSelectedSectionId(null);
    if (effectiveTool === "hand") beginPan(event);
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - bounds.left;
    const py = event.clientY - bounds.top;
    setWorkspace((ws) => {
      const nz = clampZoom(ws.camera.zoom * Math.exp(-event.deltaY * 0.0015));
      const wx = (px - ws.camera.x) / ws.camera.zoom;
      const wy = (py - ws.camera.y) / ws.camera.zoom;
      return { ...ws, camera: { x: px - wx * nz, y: py - wy * nz, zoom: nz } };
    });
  }

  // ─── Page CRUD ────────────────────────────────────────────────────────────────
  async function createPage() {
    setIsBusy(true); setNotice(null);
    try {
      const r = await fetch("/api/admin/pages", {
        method: "POST", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({}),
      });
      const payload = await readJson<{ page?: PageDocument; error?: string }>(r);
      if (!r.ok || !payload?.page) throw new Error(payload?.error ?? "Could not create a page.");
      const summary = pageToSummary(payload.page);
      setPages((c) => upsertPage(c, summary));
      setSelectedPageId(summary.id);
      setPageSources((prev) => ({ ...prev, [summary.id]: toV3Source(payload.page!.source) }));
      setPageContentSyncState((prev) => ({ ...prev, [summary.id]: "saved" }));
      setWorkspace((ws) => ({
        ...ws,
        frames: { ...ws.frames, [summary.id]: createFrameAtViewport(ws, viewportSize) },
        pageOrder: [...ws.pageOrder, summary.id],
      }));
      setNotice({ kind: "success", message: "New page created." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not create a page." });
    } finally { setIsBusy(false); }
  }

  async function savePageDetails() {
    if (!selectedPage) return;
    setIsBusy(true); setNotice(null);
    try {
      const r = await fetch(`/api/admin/pages/${selectedPage.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        credentials: "same-origin", body: JSON.stringify({ title: titleDraft, slug: slugDraft }),
      });
      const payload = await readJson<{ page?: PageDocument; error?: string }>(r);
      if (!r.ok || !payload?.page) throw new Error(payload?.error ?? "Could not save page details.");
      updatePageFromDocument(payload.page);
      setNotice({ kind: "success", message: "Page details saved." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not save page details." });
    } finally { setIsBusy(false); }
  }

  async function changePageStatus(targetStatus: "published" | "draft") {
    if (!selectedPage) return;
    setIsBusy(true); setNotice(null);
    try {
      const r = await fetch(`/api/admin/pages/${selectedPage.id}/${targetStatus === "published" ? "publish" : "unpublish"}`, {
        method: "POST", credentials: "same-origin",
      });
      const payload = await readJson<{ page?: PageDocument; error?: string }>(r);
      if (!r.ok || !payload?.page) throw new Error(payload?.error ?? "Could not change page status.");
      updatePageFromDocument(payload.page);
      setNotice({ kind: "success", message: targetStatus === "published" ? "Page is now live." : "Page moved to draft." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not change page status." });
    } finally { setIsBusy(false); }
  }

  async function deletePage() {
    if (!selectedPage) return;
    if (!window.confirm(`Delete "${selectedPage.title}"?`)) return;
    setIsBusy(true); setNotice(null);
    try {
      const r = await fetch(`/api/admin/pages/${selectedPage.id}`, { method: "DELETE", credentials: "same-origin" });
      const payload = await readJson<{ success?: boolean; error?: string }>(r);
      if (!r.ok || !payload?.success) throw new Error(payload?.error ?? "Could not delete the page.");
      const remaining = pages.filter((p) => p.id !== selectedPage.id);
      setPages(remaining);
      setWorkspace((ws) => removeFrameFromWorkspace(ws, selectedPage.id));
      setPageContentSyncState((prev) => {
        const next = { ...prev };
        delete next[selectedPage.id];
        return next;
      });
      setSelectedPageId(remaining[0]?.id ?? null);
      setSelectedElementId(null);
      setSelectedSectionId(null);
      setNotice({ kind: "success", message: "Page deleted." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not delete the page." });
    } finally { setIsBusy(false); }
  }

  async function logout() {
    setIsBusy(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST", credentials: "same-origin" });
    } finally { router.push("/admin/login"); router.refresh(); }
  }

  const activePath = slugToPath(slugDraft || selectedPage?.slug || "home");
  const pageDetailsDirty = !!selectedPage && (titleDraft.trim() !== selectedPage.title || slugDraft.trim() !== selectedPage.slug);
  const canvasBackground = createCanvasBackground(workspace.camera);

  const TOOL_BUTTONS: { id: EditorCanvasTool; label: string; icon: string; key: string }[] = [
    { id: "select", label: "Select", icon: ICONS.cursor, key: "V" },
    { id: "hand", label: "Hand", icon: ICONS.hand, key: "H" },
    { id: "rectangle", label: "Rectangle", icon: ICONS.rect, key: "R" },
    { id: "vector", label: "Vector", icon: ICONS.vector, key: "P" },
    { id: "text", label: "Text", icon: ICONS.text, key: "T" },
    { id: "image", label: "Image", icon: ICONS.image, key: "I" },
    { id: "button", label: "Button", icon: ICONS.button, key: "B" },
  ];

  function zoomCamera(
    nextZoom: number,
    anchor = { x: viewportSize.width / 2, y: viewportSize.height / 2 },
  ) {
    setWorkspace((ws) => {
      const zoom = clampZoom(nextZoom);
      const wx = (anchor.x - ws.camera.x) / ws.camera.zoom;
      const wy = (anchor.y - ws.camera.y) / ws.camera.zoom;

      return {
        ...ws,
        camera: {
          x: anchor.x - wx * zoom,
          y: anchor.y - wy * zoom,
          zoom,
        },
      };
    });
  }

  function zoomBy(multiplier: number) {
    zoomCamera(workspace.camera.zoom * multiplier);
  }

  function fitAllPages() {
    setWorkspace((ws) => {
      const bounds = getWorkspaceBounds(ws);

      if (!bounds || viewportSize.width <= 0 || viewportSize.height <= 0) {
        return ws;
      }

      const padding = 160;
      const availableWidth = Math.max(320, viewportSize.width - padding * 2);
      const availableHeight = Math.max(220, viewportSize.height - padding * 2);
      const nextZoom = clampZoom(
        Math.min(
          availableWidth / Math.max(bounds.width, 1),
          availableHeight / Math.max(bounds.height, 1),
        ),
      );

      return {
        ...ws,
        camera: {
          x: viewportSize.width / 2 - (bounds.left + bounds.width / 2) * nextZoom,
          y: viewportSize.height / 2 - (bounds.top + bounds.height / 2) * nextZoom,
          zoom: nextZoom,
        },
      };
    });
  }

  function setFrameViewport(pageId: string, vp: FrameViewportPreset) {
    setWorkspace((ws) => ({
      ...ws,
      frames: { ...ws.frames, [pageId]: { ...ws.frames[pageId], viewport: vp } },
    }));
  }

  function tidyPageFrames() {
    setWorkspace((ws) => {
      const nextFrames = { ...ws.frames };

      ws.pageOrder.forEach((pageId, index) => {
        const existing = ws.frames[pageId];
        if (!existing) return;

        const fresh = createTidyFrameLayout(index);
        nextFrames[pageId] = {
          ...existing,
          x: fresh.x,
          y: fresh.y,
          zIndex: index + 1,
        };
      });

      return {
        ...ws,
        frames: nextFrames,
      };
    });
  }

  const layoutColumns = `72px ${isLeftPanelCollapsed ? "0px" : "320px"} minmax(0,1fr) ${isInspectorCollapsed ? "0px" : "340px"}`;

  return (
    <div className="relative h-screen overflow-hidden bg-[#202124] text-slate-100">
      <div className="grid h-full min-h-0 transition-[grid-template-columns] duration-200" style={{ gridTemplateColumns: layoutColumns }}>

        {/* ── Left icon rail ── */}
        <aside className="flex h-full flex-col items-center border-r border-white/8 bg-[#242526] py-4">
          <div className="flex flex-col items-center gap-3">
            <button
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-white transition hover:bg-white/10"
              onClick={() => setIsLeftPanelCollapsed((current) => !current)}
              title={isLeftPanelCollapsed ? "Show left panel" : "Hide left panel"}
              type="button"
            >
              <Icon
                className={cn(
                  "h-5 w-5 transition-transform",
                  isLeftPanelCollapsed ? "rotate-90" : "-rotate-90",
                )}
                d={ICONS.chevronUp}
              />
            </button>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-white">
              <Icon className="h-6 w-6" d={ICONS.pages} />
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-3">
            {(["pages", "layers", "assets"] as EditorLeftPanelTab[]).map((id) => {
              const iconD = id === "pages" ? ICONS.pages : id === "layers" ? ICONS.layers : ICONS.assets;
              return (
                <button
                  key={id}
                  className={cn(
                    "flex w-14 flex-col items-center gap-1 rounded-2xl px-2 py-3 text-[11px] font-medium transition",
                    leftPanelTab === id ? "bg-[#4b6cb7] text-white shadow-[0_18px_50px_rgba(32,87,172,0.35)]" : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                  )}
                  onClick={() => {
                    setLeftPanelTab(id);
                    setIsLeftPanelCollapsed(false);
                  }}
                  type="button"
                >
                  <Icon className="h-5 w-5" d={iconD} />
                  <span className="capitalize">{id}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-auto flex flex-col items-center gap-3">
            <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-slate-300">
              {(workspace.camera.zoom * 100).toFixed(0)}%
            </div>
            <button
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              disabled={isBusy}
              onClick={() => void logout()}
              type="button"
            >
              <Icon className="h-5 w-5" d={ICONS.logout} />
            </button>
          </div>
        </aside>

        {/* ── Left panel ── */}
        <aside
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden bg-[#2a2b2d] transition-opacity duration-200",
            isLeftPanelCollapsed
              ? "pointer-events-none border-r border-transparent opacity-0"
              : "border-r border-white/8 opacity-100",
          )}
        >
          <div className="border-b border-white/8 px-5 pb-4 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xl font-semibold tracking-tight text-white">Site canvas</p>
                <p className="mt-1 text-sm text-slate-400">Pages arranged in one workspace.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/20 hover:bg-white/8"
                  onClick={() => setIsLeftPanelCollapsed(true)}
                  title="Hide left panel"
                  type="button"
                >
                  <Icon className="h-4 w-4 -rotate-90" d={ICONS.chevronUp} />
                </button>
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/20 hover:bg-white/8 disabled:opacity-50"
                  disabled={isBusy}
                  onClick={() => void createPage()}
                  type="button"
                >
                  <Icon className="h-5 w-5" d={ICONS.plus} />
                </button>
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {/* Pages tab */}
            {leftPanelTab === "pages" && (
              <div className="space-y-3">
                {sortPages(pages).map((page) => {
                  const sel = page.id === selectedPageId;
                  return (
                    <button
                      key={page.id}
                      className={cn(
                        "w-full rounded-2xl border px-4 py-3 text-left transition",
                        sel ? "border-[#6ea2ff]/60 bg-[#2f4c7a]/45 text-white" : "border-white/8 bg-white/3 text-slate-200 hover:border-white/16 hover:bg-white/6",
                      )}
                      onClick={() => selectFrame(page.id)}
                      type="button"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-medium">{page.title}</span>
                        <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                          page.status === "published" ? "bg-emerald-500/18 text-emerald-100" : "bg-slate-700 text-slate-200")}>
                          {page.status}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-400">{slugToPath(page.slug)}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Layers tab */}
            {leftPanelTab === "layers" && (
              <div className="space-y-2">
                {!selectedPage ? (
                  <p className="text-sm text-slate-400">Select a page to see its layers.</p>
                ) : !currentSource ? (
                  <p className="text-sm text-slate-400">Loading…</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">{selectedPage.title}</p>
                      <button
                        className="text-xs text-[#68a1ff] hover:text-white"
                        onClick={() => setSectionLibraryOpen(true)}
                        type="button"
                      >
                        + Section
                      </button>
                    </div>

                    {currentSource.sections.map((sec) => {
                      const def = getSectionDefinition(sec.type);
                      const isSel = selectedSectionId === sec.id;
                      const isCollapsed = collapsedLayerSections[sec.id] ?? false;
                      const isVisible = sec.props.visible !== false;
                      const isClipping = sec.props.clipChildren !== false;
                      const children = currentSource.elements
                        .filter((el) => el.sectionId === sec.id)
                        .sort((a, b) => b.zIndex - a.zIndex);

                      return (
                        <div key={sec.id} className="space-y-1">
                          <div
                            className={cn(
                              "group flex w-full items-center gap-2 rounded-xl border px-2 py-2 text-left text-xs transition",
                              isSel ? "border-[#4d8dff]/55 bg-[#2a3f65]/55 text-white" : "border-white/8 bg-white/3 text-slate-300 hover:border-white/14 hover:bg-white/5",
                              !isVisible && "opacity-55",
                              layerDropTarget?.kind === "section" && layerDropTarget.sectionId === sec.id && "ring-1 ring-[#68a1ff]",
                            )}
                            onDragOver={(event) => {
                              if (!readDraggedElementId(event)) return;
                              event.preventDefault();
                              event.dataTransfer.dropEffect = "move";
                              setLayerDropTarget({ kind: "section", sectionId: sec.id });
                            }}
                            onDrop={(event) => handleLayerDropOnSection(event, sec.id)}
                          >
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleLayerSectionCollapsed(sec.id);
                              }}
                              title={isCollapsed ? "Expand group" : "Collapse group"}
                              type="button"
                            >
                              <Icon
                                className={cn("h-3.5 w-3.5 transition-transform", isCollapsed ? "rotate-90" : "rotate-180")}
                                d={ICONS.chevronUp}
                              />
                            </button>
                            <button
                              className="min-w-0 flex-1 text-left"
                              onClick={() => { selectFrame(selectedPage.id); handleSectionSelect(sec.id); }}
                              type="button"
                            >
                              <span className="flex items-center gap-2">
                                <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500" d={ICONS.sections} />
                                <span className="truncate text-sm font-medium">{def.label}</span>
                              </span>
                            </button>
                            <span className="shrink-0 text-[10px] text-slate-500">{children.length}</span>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                clipboardRef.current = { kind: "section", section: sec, elements: children };
                              }}
                              title="Copy group"
                              type="button"
                            >
                              C
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleSectionVisibility(sec.id);
                              }}
                              title={isVisible ? "Hide group" : "Show group"}
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.eye} />
                            </button>
                            <button
                              className={cn(
                                "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold transition hover:bg-white/8 hover:text-white",
                                isClipping ? "text-[#8db6ff]" : "text-slate-500",
                              )}
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleSectionClipChildren(sec.id);
                              }}
                              title={isClipping ? "Clip children: on" : "Clip children: off"}
                              type="button"
                            >
                              M
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleSectionMove(sec.id, "up");
                              }}
                              title="Move group up"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.chevronUp} />
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleSectionMove(sec.id, "down");
                              }}
                              title="Move group down"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.chevronDown} />
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/12 hover:text-rose-100"
                              onClick={(event) => {
                                event.stopPropagation();
                                handleSectionDelete(sec.id);
                              }}
                              title="Delete group"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.trash} />
                            </button>
                          </div>

                          {!isCollapsed && (
                            <div
                              className="ml-4 space-y-1 border-l border-white/8 pl-3"
                              onDragOver={(event) => {
                                if (children.length > 0 || !readDraggedElementId(event)) return;
                                event.preventDefault();
                                event.dataTransfer.dropEffect = "move";
                                setLayerDropTarget({ kind: "section", sectionId: sec.id });
                              }}
                              onDrop={(event) => {
                                if (children.length > 0) return;
                                handleLayerDropOnSection(event, sec.id);
                              }}
                            >
                              {children.length === 0 ? (
                                <p className="px-3 py-2 text-[11px] text-slate-500">No layers in this group.</p>
                              ) : (
                                children.map((el) => {
                                  const isElementSelected = selectedElementId === el.id;
                                  const iconD = el.type === "rectangle" ? ICONS.rect : el.type === "text" ? ICONS.text : el.type === "image" ? ICONS.image : ICONS.button;
                                  const visibleOverride = el.responsive?.[selectedFrameViewport]?.visible;
                                  const isElementVisible =
                                    visibleOverride !== undefined
                                      ? visibleOverride !== false
                                      : selectedFrameViewport === "mobile" && el.mobile?.visible === false
                                      ? false
                                      : selectedFrameViewport === "desktop" && el.desktop?.visible === false
                                      ? false
                                      : true;
                                  const isDropTarget =
                                    layerDropTarget?.kind === "element" &&
                                    layerDropTarget.elementId === el.id;
                                  return (
                                    <div
                                      key={el.id}
                                      draggable
                                      className={cn(
                                        "group flex w-full cursor-grab items-center gap-1 rounded-xl border px-2 py-1.5 text-left text-xs transition active:cursor-grabbing",
                                        isElementSelected ? "border-[#4d8dff]/40 bg-[#2a3f65]/40 text-white" : "border-white/8 bg-white/3 text-slate-300 hover:border-white/14 hover:bg-white/5",
                                        (!isElementVisible || el.locked) && "opacity-65",
                                        layerDrag?.elementId === el.id && "opacity-35",
                                        isDropTarget && layerDropTarget.placement === "above" && "shadow-[inset_0_2px_0_#68a1ff]",
                                        isDropTarget && layerDropTarget.placement === "below" && "shadow-[inset_0_-2px_0_#68a1ff]",
                                      )}
                                      onDragEnd={handleLayerDragEnd}
                                      onDragOver={(event) => {
                                        const draggedId = readDraggedElementId(event);
                                        if (!draggedId || draggedId === el.id) return;
                                        event.preventDefault();
                                        event.dataTransfer.dropEffect = "move";
                                        setLayerDropTarget({
                                          kind: "element",
                                          elementId: el.id,
                                          placement: getLayerDropPlacement(event),
                                        });
                                      }}
                                      onDragStart={(event) => handleLayerDragStart(event, el.id)}
                                      onDrop={(event) => handleLayerDropOnElement(event, el.id)}
                                    >
                                      <button
                                        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left"
                                        onClick={() => { selectFrame(selectedPage.id); handleElementSelect(el.id); }}
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500" d={iconD} />
                                        <span className="truncate">{el.name}</span>
                                      </button>
                                      <button
                                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          duplicateElement(el.id);
                                        }}
                                        title="Duplicate layer"
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={ICONS.copy} />
                                      </button>
                                      <button
                                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          toggleElementVisibility(el.id);
                                        }}
                                        title={isElementVisible ? "Hide layer on this viewport" : "Show layer on this viewport"}
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={ICONS.eye} />
                                      </button>
                                      <button
                                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          toggleElementLock(el.id);
                                        }}
                                        title={el.locked ? "Unlock layer" : "Lock layer"}
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={el.locked ? ICONS.lock : ICONS.unlock} />
                                      </button>
                                      <button
                                        className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white group-hover:flex"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          moveElementLayer(el.id, "up");
                                        }}
                                        title="Move layer up"
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={ICONS.chevronUp} />
                                      </button>
                                      <button
                                        className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white group-hover:flex"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          moveElementLayer(el.id, "down");
                                        }}
                                        title="Move layer down"
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={ICONS.chevronDown} />
                                      </button>
                                      <button
                                        className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/12 hover:text-rose-100 group-hover:flex"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          deleteElementById(el.id);
                                        }}
                                        title="Delete layer"
                                        type="button"
                                      >
                                        <Icon className="h-3.5 w-3.5" d={ICONS.trash} />
                                      </button>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {/* Page-level free elements */}
                    {(() => {
                      const pageLevelElements = [...currentSource.elements]
                        .filter((el) => !el.sectionId)
                        .sort((a, b) => b.zIndex - a.zIndex);

                      return pageLevelElements;
                    })()
                      .map((el) => {
                        const isSel = selectedElementId === el.id;
                        const iconD = el.type === "rectangle" ? ICONS.rect : el.type === "text" ? ICONS.text : el.type === "image" ? ICONS.image : ICONS.button;
                        const visibleOverride = el.responsive?.[selectedFrameViewport]?.visible;
                        const isElementVisible =
                          visibleOverride !== undefined
                            ? visibleOverride !== false
                            : selectedFrameViewport === "mobile" && el.mobile?.visible === false
                            ? false
                            : selectedFrameViewport === "desktop" && el.desktop?.visible === false
                            ? false
                            : true;
                        const isDropTarget =
                          layerDropTarget?.kind === "element" &&
                          layerDropTarget.elementId === el.id;
                        return (
                          <div
                            key={el.id}
                            draggable
                            className={cn(
                              "group flex w-full cursor-grab items-center gap-1 rounded-xl border px-2 py-1.5 text-left text-xs transition active:cursor-grabbing",
                              isSel ? "border-[#4d8dff]/40 bg-[#2a3f65]/40 text-white" : "border-white/8 bg-white/3 text-slate-300 hover:border-white/14 hover:bg-white/5",
                              (!isElementVisible || el.locked) && "opacity-65",
                              layerDrag?.elementId === el.id && "opacity-35",
                              isDropTarget && layerDropTarget.placement === "above" && "shadow-[inset_0_2px_0_#68a1ff]",
                              isDropTarget && layerDropTarget.placement === "below" && "shadow-[inset_0_-2px_0_#68a1ff]",
                            )}
                            onDragEnd={handleLayerDragEnd}
                            onDragOver={(event) => {
                              const draggedId = readDraggedElementId(event);
                              if (!draggedId || draggedId === el.id) return;
                              event.preventDefault();
                              event.dataTransfer.dropEffect = "move";
                              setLayerDropTarget({
                                kind: "element",
                                elementId: el.id,
                                placement: getLayerDropPlacement(event),
                              });
                            }}
                            onDragStart={(event) => handleLayerDragStart(event, el.id)}
                            onDrop={(event) => handleLayerDropOnElement(event, el.id)}
                          >
                            <button
                              className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left"
                              onClick={() => { selectFrame(selectedPage.id); handleElementSelect(el.id); }}
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0 text-slate-500" d={iconD} />
                              <span className="truncate">{el.name}</span>
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                duplicateElement(el.id);
                              }}
                              title="Duplicate layer"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.copy} />
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleElementVisibility(el.id);
                              }}
                              title={isElementVisible ? "Hide layer on this viewport" : "Show layer on this viewport"}
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.eye} />
                            </button>
                            <button
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white"
                              onClick={(event) => {
                                event.stopPropagation();
                                toggleElementLock(el.id);
                              }}
                              title={el.locked ? "Unlock layer" : "Lock layer"}
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={el.locked ? ICONS.lock : ICONS.unlock} />
                            </button>
                            <button
                              className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white group-hover:flex"
                              onClick={(event) => {
                                event.stopPropagation();
                                moveElementLayer(el.id, "up");
                              }}
                              title="Move layer up"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.chevronUp} />
                            </button>
                            <button
                              className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/8 hover:text-white group-hover:flex"
                              onClick={(event) => {
                                event.stopPropagation();
                                moveElementLayer(el.id, "down");
                              }}
                              title="Move layer down"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.chevronDown} />
                            </button>
                            <button
                              className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-500/12 hover:text-rose-100 group-hover:flex"
                              onClick={(event) => {
                                event.stopPropagation();
                                deleteElementById(el.id);
                              }}
                              title="Delete layer"
                              type="button"
                            >
                              <Icon className="h-3.5 w-3.5" d={ICONS.trash} />
                            </button>
                          </div>
                        );
                      })}

                    {layerDrag && (
                      <div
                        className={cn(
                          "mt-3 rounded-xl border border-dashed px-3 py-2 text-center text-[11px] text-slate-500 transition",
                          layerDropTarget?.kind === "page"
                            ? "border-[#68a1ff] bg-[#68a1ff]/8 text-[#9dc1ff]"
                            : "border-white/10 bg-white/3",
                        )}
                        onDragOver={(event) => {
                          if (!readDraggedElementId(event)) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          setLayerDropTarget({ kind: "page" });
                        }}
                        onDrop={handleLayerDropOnPage}
                      >
                        Drop here for page-level layer
                      </div>
                    )}

                    {currentSource.sections.length === 0 && currentSource.elements.length === 0 && (
                      <p className="pt-4 text-center text-xs text-slate-500">Empty page. Draw a shape or add a section.</p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Assets tab */}
            {leftPanelTab === "assets" && (
              <div className="rounded-3xl border border-white/8 bg-white/4 p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Assets</p>
                <p className="mt-3 text-sm leading-7 text-slate-300">Image upload and media library coming soon.</p>
              </div>
            )}
          </div>
        </aside>

        {/* ── Canvas ── */}
        <main className="relative min-h-0 min-w-0 overflow-hidden bg-[#f1f1ee]">
          {/* Status bar */}
          <div className="pointer-events-none absolute left-6 top-6 z-20 flex items-center gap-3">
            <div className="pointer-events-auto rounded-2xl border border-black/8 bg-white/78 px-4 py-3 shadow-[0_24px_70px_rgba(15,23,42,0.12)] backdrop-blur">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Workspace</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {workspaceSyncState === "saving" ? "Saving…" : workspaceSyncState === "error" ? "Save failed" : "Saved"}
              </p>
            </div>
            <div className="pointer-events-auto rounded-2xl border border-black/8 bg-white/78 px-4 py-3 shadow-[0_24px_70px_rgba(15,23,42,0.12)] backdrop-blur">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Page content</p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {currentPageContentState === "saving"
                  ? "Saving…"
                  : currentPageContentState === "error"
                  ? "Save failed"
                  : "Saved"}
              </p>
            </div>
          </div>

          <div
            ref={viewportRef}
            className={cn(
              "relative h-full overflow-hidden",
              effectiveTool === "hand" ? "cursor-grab" : isDrawTool(effectiveTool) ? "cursor-crosshair" : "cursor-default",
            )}
            onPointerCancel={clearInteraction}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={clearInteraction}
            onWheel={handleWheel}
            style={canvasBackground}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ transform: `translate(${workspace.camera.x}px,${workspace.camera.y}px) scale(${workspace.camera.zoom})`, width: 1, height: 1 }}
            >
              {frameIds.map((pageId) => {
                const page = pagesById.get(pageId);
                const frame = workspace.frames[pageId];
                if (!page || !frame) return null;
                const mounted = shouldMountFrame(frame, workspace.camera, viewportSize);
                const selected = selectedPageId === page.id;
                const source = pageSources[pageId];
                const viewportPreset = frame.viewport ?? "desktop";
                const renderedFrameWidth = getFrameWidthForViewport(viewportPreset);
                const previewHref = `/admin/preview/${page.id}?viewport=${viewportPreset}`;

                return (
                  <div
                    key={page.id}
                    className="absolute"
                    style={{ left: frame.x, top: frame.y, width: renderedFrameWidth, zIndex: frame.zIndex }}
                  >
                    <div
                      className={cn(
                        "overflow-hidden rounded-[18px] border bg-[#f7f7f5] shadow-[0_36px_110px_rgba(15,23,42,0.22)] transition",
                        selected ? "border-[#4d8dff] ring-2 ring-[#4d8dff]/30" : "border-black/10",
                      )}
                      onClick={() => selectFrame(page.id)}
                    >
                      {/* Frame header */}
                      <div
                        className={cn(
                          "flex h-14 cursor-grab items-center justify-between border-b px-4 active:cursor-grabbing",
                          selected ? "border-[#4d8dff]/35 bg-[#e9f2ff]" : "border-black/8 bg-white/80",
                        )}
                        onPointerDown={(e) => beginFrameDrag(e, page.id)}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <button
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-900"
                            onPointerDown={(e) => beginFrameDrag(e, page.id)}
                            type="button"
                            title="Drag page"
                          >
                            <Icon className="h-4 w-4" d={ICONS.move} />
                          </button>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{page.title}</p>
                            <p className="truncate text-xs text-slate-500">{slugToPath(page.slug)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {/* Viewport toggle: Desktop / Tablet / Mobile */}
                          <div
                            className="flex items-center gap-0.5 rounded-full border border-black/8 bg-black/5 p-0.5"
                            data-frame-action="true"
                          >
                            {(["desktop", "tablet", "mobile"] as FrameViewportPreset[]).map((vp) => {
                              const label = FRAME_VIEWPORTS[vp].shortLabel;
                              const active = viewportPreset === vp;
                              return (
                                <button
                                  key={vp}
                                  className={cn(
                                    "h-6 w-6 rounded-full text-[10px] font-bold transition",
                                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
                                  )}
                                  data-frame-action="true"
                                  onClick={(e) => { e.stopPropagation(); setFrameViewport(page.id, vp); }}
                                  title={`${vp.charAt(0).toUpperCase() + vp.slice(1)} viewport`}
                                  type="button"
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                          <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                            page.status === "published" ? "bg-emerald-500/14 text-emerald-800" : "bg-slate-200 text-slate-700")}>
                            {page.status}
                          </span>
                          <button
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-900"
                            data-frame-action="true"
                            onClick={(e) => { e.stopPropagation(); setSectionLibraryOpen(true); setSelectedPageId(page.id); }}
                            type="button"
                            title="Add section"
                          >
                            <Icon className="h-4 w-4" d={ICONS.plus} />
                          </button>
                          <a
                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-black/5 hover:text-slate-900"
                            data-frame-action="true"
                            href={previewHref}
                            rel="noreferrer"
                            target="_blank"
                            title="Open live preview"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Icon className="h-4 w-4" d={ICONS.eye} />
                            <span>Preview</span>
                          </a>
                        </div>
                      </div>

                      {/* Frame content */}
                      <div className="relative bg-white" style={{ minHeight: frame.height }}>
                        {!mounted ? (
                          <div className="flex h-full items-center justify-center bg-[linear-gradient(180deg,#fafaf8,#f0efe9)] px-10 text-center" style={{ height: frame.height }}>
                            <div>
                              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">Offscreen — paused</p>
                              <p className="mt-3 text-sm text-slate-700">Zoom in or scroll to this frame to load it.</p>
                            </div>
                          </div>
                        ) : !source ? (
                          <div className="flex h-full items-center justify-center" style={{ height: frame.height }}>
                            <p className="text-xs text-slate-400">Loading…</p>
                          </div>
                        ) : (
                          <div className="mx-auto transition-[width]" style={{ width: renderedFrameWidth }}>
                            <CanvasFrame
                              activeTool={effectiveTool}
                              pages={pages}
                              selectedIds={selectedPageId === pageId ? selectedIds : []}
                              selectedSectionId={selectedPageId === pageId ? selectedSectionId : null}
                              source={source}
                              viewport={viewportPreset}
                              zoom={workspace.camera.zoom}
                              onElementChange={(elementId, updates) =>
                                handleElementChange(pageId, elementId, updates, { skipHistory: true })
                              }
                              onElementCreate={(element) => {
                                selectFrame(pageId);
                                handleElementCreate(pageId, element);
                              }}
                              onElementSelect={(id) => {
                                selectFrame(pageId);
                                handleElementSelect(id);
                              }}
                              onElementToggleSelect={(id) => {
                                selectFrame(pageId);
                                handleElementToggleSelect(id);
                              }}
                              onSectionSelect={(id) => {
                                selectFrame(pageId);
                                handleSectionSelect(id);
                              }}
                              onSectionChange={(sectionId, updates, options) =>
                                handleSectionPropsPatch(pageId, sectionId, updates, options)
                              }
                              selectedSectionSubTarget={
                                selectedPageId === pageId ? selectedSectionSubTarget : null
                              }
                              onSectionSubTargetSelect={(sectionId, target) => {
                                selectFrame(pageId);
                                handleSectionSubTargetSelect(sectionId, target);
                              }}
                              onSectionInteractionStart={() => handleElementDragStart(pageId)}
                              onSectionInteractionCommit={() => handleElementDragCommit(pageId)}
                              onElementDragStart={() => handleElementDragStart(pageId)}
                              onElementDragCommit={() => handleElementDragCommit(pageId)}
                              onElementResizeStart={() => handleElementDragStart(pageId)}
                              onElementResizeCommit={() => handleElementDragCommit(pageId)}
                              onHeightChange={(h) => handleFrameHeightChange(pageId, h)}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Toolbar */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center">
            {isToolbarCollapsed ? (
              <button
                className="pointer-events-auto inline-flex items-center gap-3 rounded-full border border-black/10 bg-[#2b2d2f]/92 px-4 py-3 text-sm font-medium text-slate-100 shadow-[0_24px_70px_rgba(15,23,42,0.35)] backdrop-blur transition hover:bg-[#34373a]"
                onClick={() => setIsToolbarCollapsed(false)}
                type="button"
              >
                <Icon className="h-4 w-4 rotate-180" d={ICONS.chevronDown} />
                <span>Tools</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-slate-300">
                  {(workspace.camera.zoom * 100).toFixed(0)}%
                </span>
              </button>
            ) : (
              <div className="pointer-events-auto inline-flex items-center gap-1 rounded-[22px] border border-black/10 bg-[#2b2d2f]/92 px-3 py-3 text-white shadow-[0_24px_70px_rgba(15,23,42,0.35)] backdrop-blur">
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/8"
                  onClick={() => setIsToolbarCollapsed(true)}
                  type="button"
                  title="Hide tools"
                >
                  <Icon className="h-4 w-4" d={ICONS.chevronDown} />
                </button>
                <div className="mx-1 h-8 w-px bg-white/10" />
                {TOOL_BUTTONS.map((tool, i) => (
                  <>
                    {i === 2 && <div key={`sep-${tool.id}`} className="mx-1 h-8 w-px bg-white/10" />}
                    <button
                      key={tool.id}
                      className={cn(
                        "inline-flex flex-col items-center gap-0.5 rounded-2xl px-3 py-2 transition",
                        effectiveTool === tool.id ? "bg-[#1682ff] text-white" : "text-slate-300 hover:bg-white/8",
                      )}
                      onClick={() => setActiveTool(tool.id)}
                      title={`${tool.label} (${tool.key})`}
                      type="button"
                    >
                      <Icon className="h-4 w-4" d={tool.icon} />
                      <span className="text-[10px]">{tool.label}</span>
                    </button>
                  </>
                ))}
                <div className="mx-1 h-8 w-px bg-white/10" />
                <button
                  className="inline-flex flex-col items-center gap-0.5 rounded-2xl px-3 py-2 text-slate-300 transition hover:bg-white/8"
                  onClick={() => setSectionLibraryOpen(true)}
                  type="button"
                  title="Insert section"
                >
                  <Icon className="h-4 w-4" d={ICONS.sections} />
                  <span className="text-[10px]">Section</span>
                </button>
                <div className="mx-1 h-8 w-px bg-white/10" />
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/8"
                  onClick={() => zoomBy(1 / 1.2)}
                  type="button"
                  title="Zoom out"
                >
                  <Icon className="h-4 w-4" d={ICONS.minus} />
                </button>
                <button
                  className="inline-flex min-w-16 items-center justify-center rounded-2xl px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/8"
                  onClick={fitAllPages}
                  type="button"
                  title="Fit all pages"
                >
                  {(workspace.camera.zoom * 100).toFixed(0)}%
                </button>
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/8"
                  onClick={() => zoomBy(1.2)}
                  type="button"
                  title="Zoom in"
                >
                  <Icon className="h-4 w-4" d={ICONS.plus} />
                </button>
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/8"
                  onClick={fitAllPages}
                  type="button"
                  title="Fit all pages"
                >
                  <Icon className="h-4 w-4" d={ICONS.fit} />
                </button>
                <button
                  className="inline-flex h-10 w-10 items-center justify-center rounded-2xl text-slate-300 transition hover:bg-white/8"
                  onClick={tidyPageFrames}
                  type="button"
                  title="Tidy page layout"
                >
                  <Icon className="h-4 w-4" d={ICONS.tidy} />
                </button>
              </div>
            )}
          </div>
        </main>

        {/* ── Right inspector ── */}
        <aside
          className={cn(
            "flex h-full min-h-0 flex-col overflow-hidden bg-[#2a2b2d] transition-opacity duration-200",
            isInspectorCollapsed
              ? "pointer-events-none border-l border-transparent opacity-0"
              : "border-l border-white/8 opacity-100",
          )}
        >
          <div className="border-b border-white/8 px-5 pb-4 pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xl font-semibold tracking-tight text-white">Inspector</p>
                <p className="mt-1 text-sm text-slate-400">
                  {selectedElement
                    ? `${elementTypeLabel(selectedElement.type)} properties`
                    : selectedSection && selectedSectionSubTarget
                    ? `Navbar ${selectedSectionSubTarget.kind} properties`
                    : selectedSection
                    ? "Section properties"
                    : selectedPage
                    ? "Page details"
                    : "Nothing selected"}
                </p>
              </div>
              <button
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/20 hover:bg-white/8"
                onClick={() => setIsInspectorCollapsed(true)}
                title="Hide inspector"
                type="button"
              >
                <Icon className="h-4 w-4 rotate-90" d={ICONS.chevronUp} />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
            {/* Multi-select alignment panel */}
            {selectedIds.length >= 2 && (
              <div className="mb-4 rounded-2xl border border-white/8 bg-white/3 p-3">
                <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                  {selectedIds.length} elements selected
                </p>

                {/* Horizontal align */}
                <p className="mb-1 text-[9px] uppercase tracking-widest text-slate-600">Align H</p>
                <div className="mb-2 grid grid-cols-3 gap-1">
                  {(["left", "center-h", "right"] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      title={dir === "center-h" ? "Center" : dir.charAt(0).toUpperCase() + dir.slice(1)}
                      className="flex flex-col items-center gap-0.5 rounded-lg bg-white/5 py-2 transition hover:bg-white/10"
                      onClick={() => alignSelectedElements(dir)}
                    >
                      <svg width="18" height="14" viewBox="0 0 18 14" fill="currentColor" className="text-slate-400">
                        {dir === "left" && (<><rect x="2" y="0" width="1.5" height="14"/><rect x="4.5" y="2" width="11" height="3"/><rect x="4.5" y="7" width="7" height="3"/></>)}
                        {dir === "center-h" && (<><rect x="8.25" y="0" width="1.5" height="14"/><rect x="3" y="2" width="12" height="3"/><rect x="5" y="7" width="8" height="3"/></>)}
                        {dir === "right" && (<><rect x="14.5" y="0" width="1.5" height="14"/><rect x="2.5" y="2" width="11" height="3"/><rect x="6.5" y="7" width="7" height="3"/></>)}
                      </svg>
                      <span className="text-[9px] text-slate-500">{dir === "center-h" ? "Center" : dir.charAt(0).toUpperCase() + dir.slice(1)}</span>
                    </button>
                  ))}
                </div>

                {/* Vertical align */}
                <p className="mb-1 text-[9px] uppercase tracking-widest text-slate-600">Align V</p>
                <div className="mb-2 grid grid-cols-3 gap-1">
                  {(["top", "middle-v", "bottom"] as const).map((dir) => (
                    <button
                      key={dir}
                      type="button"
                      title={dir === "middle-v" ? "Middle" : dir.charAt(0).toUpperCase() + dir.slice(1)}
                      className="flex flex-col items-center gap-0.5 rounded-lg bg-white/5 py-2 transition hover:bg-white/10"
                      onClick={() => alignSelectedElements(dir)}
                    >
                      <svg width="14" height="18" viewBox="0 0 14 18" fill="currentColor" className="text-slate-400">
                        {dir === "top" && (<><rect x="0" y="2" width="14" height="1.5"/><rect x="2" y="4.5" width="3" height="11"/><rect x="7" y="4.5" width="3" height="7"/></>)}
                        {dir === "middle-v" && (<><rect x="0" y="8.25" width="14" height="1.5"/><rect x="2" y="3" width="3" height="12"/><rect x="7" y="5" width="3" height="8"/></>)}
                        {dir === "bottom" && (<><rect x="0" y="14.5" width="14" height="1.5"/><rect x="2" y="2.5" width="3" height="11"/><rect x="7" y="6.5" width="3" height="7"/></>)}
                      </svg>
                      <span className="text-[9px] text-slate-500">{dir === "middle-v" ? "Middle" : dir.charAt(0).toUpperCase() + dir.slice(1)}</span>
                    </button>
                  ))}
                </div>

                {/* Distribute — needs 3+ */}
                {selectedIds.length >= 3 && (
                  <>
                    <p className="mb-1 text-[9px] uppercase tracking-widest text-slate-600">Distribute</p>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        className="flex flex-col items-center gap-0.5 rounded-lg bg-white/5 py-2 transition hover:bg-white/10"
                        onClick={() => distributeSelectedElements("horizontal")}
                      >
                        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" className="text-slate-400">
                          <rect x="0" y="0" width="1.5" height="12"/>
                          <rect x="16.5" y="0" width="1.5" height="12"/>
                          <rect x="5" y="2" width="8" height="8"/>
                        </svg>
                        <span className="text-[9px] text-slate-500">H spacing</span>
                      </button>
                      <button
                        type="button"
                        className="flex flex-col items-center gap-0.5 rounded-lg bg-white/5 py-2 transition hover:bg-white/10"
                        onClick={() => distributeSelectedElements("vertical")}
                      >
                        <svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor" className="text-slate-400">
                          <rect x="0" y="0" width="12" height="1.5"/>
                          <rect x="0" y="16.5" width="12" height="1.5"/>
                          <rect x="2" y="5" width="8" height="8"/>
                        </svg>
                        <span className="text-[9px] text-slate-500">V spacing</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Element inspector */}
            {selectedElement && (
              <ElementInspector
                element={selectedElement}
                elements={currentSource?.elements ?? []}
                pages={pages}
                sections={currentSource?.sections ?? []}
                frameWidth={selectedFrameRenderWidth}
                viewport={selectedFrameViewport}
                onElementChange={(updates) =>
                  selectedPageId
                    ? handleElementChange(selectedPageId, selectedElement.id, updates, {})
                    : undefined
                }
                onElementDelete={deleteSelectedElement}
              />
            )}

            {/* Section inspector */}
            {!selectedElement && selectedSection && currentSource && (
              <SectionInspector
                section={selectedSection}
                allSections={currentSource.sections}
                currentElements={currentSource.elements}
                selectedSubTarget={selectedSectionSubTarget}
                activeViewport={selectedFrameViewport}
                onSectionChange={handleSectionChange}
                onSectionDelete={handleSectionDelete}
                onSectionMove={handleSectionMove}
                onAddNavbarLink={handleAddNavbarLink}
                onAddNavbarMobileItem={handleAddNavbarMobileItem}
                onAddHeroItem={handleAddHeroItem}
                onAddSectionItem={handleAddSectionItem}
                onSeedSection={handleSeedSection}
                onSeedHero={handleSeedHero}
                onSyncNavbar={(props) => void handleSyncNavbar(props)}
              />
            )}

            {/* Page inspector */}
            {!selectedElement && !selectedSection && selectedPage && (
              <div className="space-y-5">
                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Selected page</p>
                      <p className="mt-2 text-lg font-semibold text-white">{selectedPage.title}</p>
                    </div>
                    <span className={cn("rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                      selectedPage.status === "published" ? "bg-emerald-500/16 text-emerald-100" : "bg-slate-700 text-slate-200")}>
                      {selectedPage.status}
                    </span>
                  </div>
                  <div className="mt-4 space-y-4">
                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">Title</span>
                      <input
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(e) => setTitleDraft(e.target.value)}
                        value={titleDraft}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">Slug</span>
                      <input
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(e) => setSlugDraft(e.target.value)}
                        value={slugDraft}
                      />
                    </label>
                    <div className="rounded-2xl border border-white/8 bg-black/15 px-4 py-3 text-sm text-slate-300">
                      Public path: {activePath}
                    </div>
                    <div className="flex gap-2">
                      <button
                        className="flex-1 rounded-2xl bg-[#1682ff] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1074e8] disabled:opacity-50"
                        disabled={!pageDetailsDirty || isBusy}
                        onClick={() => void savePageDetails()}
                        type="button"
                      >
                        Save details
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Publishing</p>
                  <div className="mt-4">
                    {selectedPage.status === "published" ? (
                      <button
                        className="w-full rounded-2xl border border-amber-400/20 bg-amber-500/12 px-4 py-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/18 disabled:opacity-50"
                        disabled={isBusy}
                        onClick={() => void changePageStatus("draft")}
                        type="button"
                      >
                        Move to draft
                      </button>
                    ) : (
                      <button
                        className="w-full rounded-2xl border border-emerald-400/20 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/18 disabled:opacity-50"
                        disabled={isBusy}
                        onClick={() => void changePageStatus("published")}
                        type="button"
                      >
                        Publish live
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Custom scripts</p>
                  <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
                    CSS is previewed in the editor. JavaScript runs on public pages for custom animations, widgets, and behaviour.
                  </p>
                  <div className="mt-4 space-y-3">
                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">CSS</span>
                      <textarea
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 font-mono text-xs text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(e) => setCustomCssDraft(e.target.value)}
                        placeholder=".my-class { color: red; }"
                        rows={5}
                        spellCheck={false}
                        value={customCssDraft}
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">JavaScript</span>
                      <textarea
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 font-mono text-xs text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(e) => setCustomJsDraft(e.target.value)}
                        placeholder="document.querySelector('.my-class').addEventListener('click', () => { ... });"
                        rows={5}
                        spellCheck={false}
                        value={customJsDraft}
                      />
                    </label>
                    <button
                      className="w-full rounded-2xl bg-[#1682ff] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1074e8] disabled:opacity-50"
                      disabled={!selectedPageId || !currentSource}
                      onClick={() => {
                        if (!selectedPageId || !currentSource) return;
                        updatePageSource(selectedPageId, (s) => ({
                          ...s,
                          customCss: customCssDraft,
                          customJs: customJsDraft,
                        }));
                        setNotice({ kind: "success", message: "Custom scripts saved." });
                      }}
                      type="button"
                    >
                      Save scripts
                    </button>
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">Metadata</p>
                  <div className="mt-4 space-y-2 text-sm text-slate-300">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Created</span>
                      <span>{formatDate(selectedPage.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Updated</span>
                      <span>{formatDate(selectedPage.updatedAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-rose-400/20 bg-rose-500/8 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-rose-200/80">Danger zone</p>
                  <button
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/10"
                    disabled={isBusy}
                    onClick={() => void deletePage()}
                    type="button"
                  >
                    <Icon className="h-4 w-4" d={ICONS.trash} />
                    Delete page
                  </button>
                </div>
              </div>
            )}

            {/* No selection */}
            {!selectedElement && !selectedSection && !selectedPage && (
              <div className="rounded-3xl border border-white/8 bg-white/4 p-6">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">No selection</p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  Click a page frame, element, or layer to inspect and edit it.
                </p>
                <div className="mt-5 space-y-2 text-xs text-slate-500">
                  <p><span className="font-mono text-slate-400">V</span> — select</p>
                  <p><span className="font-mono text-slate-400">H</span> — pan</p>
                  <p><span className="font-mono text-slate-400">R</span> — rectangle</p>
                  <p><span className="font-mono text-slate-400">T</span> — text</p>
                  <p><span className="font-mono text-slate-400">I</span> — image</p>
                  <p><span className="font-mono text-slate-400">B</span> — button</p>
                  <p><span className="font-mono text-slate-400">Del</span> — delete selected</p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {isInspectorCollapsed && (
        <button
          className="absolute right-4 top-1/2 z-30 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-2xl border border-white/10 bg-[#2b2d2f]/92 text-slate-100 shadow-[0_24px_70px_rgba(15,23,42,0.35)] backdrop-blur transition hover:bg-[#34373a]"
          onClick={() => setIsInspectorCollapsed(false)}
          title="Show inspector"
          type="button"
        >
          <Icon className="h-4 w-4 -rotate-90" d={ICONS.chevronUp} />
        </button>
      )}

      {/* Section library dialog */}
      <SectionLibraryDialog
        canInsertAroundSelection={!!selectedSectionId}
        isOpen={sectionLibraryOpen}
        position={sectionInsertPosition}
        setPosition={setSectionInsertPosition}
        onClose={() => setSectionLibraryOpen(false)}
        onInsert={insertSection}
      />

      {/* Notice toast */}
      {notice && (
        <div className="pointer-events-none fixed right-6 top-6 z-50">
          <div className={cn(
            "max-w-sm rounded-2xl border px-4 py-3 text-sm shadow-2xl backdrop-blur",
            notice.kind === "success" ? "border-emerald-400/25 bg-emerald-500/12 text-emerald-100" : "border-rose-400/25 bg-rose-500/12 text-rose-100",
          )}>
            {notice.message}
          </div>
        </div>
      )}
    </div>
  );
}
