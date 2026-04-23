export type PageStatus = "draft" | "published";

export type SectionTypeId =
  | "navbar"
  | "hero"
  | "logoStrip"
  | "featureGrid"
  | "testimonial"
  | "ctaBand"
  | "footer";

export interface PageSectionInstance {
  id: string;
  type: SectionTypeId;
  props: Record<string, unknown>;
}

export interface StructuredPageSource {
  version: 2;
  sections: PageSectionInstance[];
}

// ─── Free-canvas element types ────────────────────────────────────────────────

export type FreeElementType = "rectangle" | "text" | "image" | "button";

export interface ElementInteraction {
  trigger: "click";
  action: "navigate";
  targetPageId: string;
  targetSlug: string;
  transition: "none" | "fade";
}

export interface MobileOverride {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** false = hide this element on screens ≤ 767px */
  visible?: boolean;
}

export interface DesktopOverride {
  visible?: boolean;
}

export interface FreeElementBase {
  id: string;
  type: FreeElementType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  opacity: number;
  interactions: ElementInteraction[];
  /** If set, x/y are relative to this section's top-left corner. */
  sectionId?: string;
  /**
   * Horizontal position as a fraction of the section/frame width (0–1).
   * Present on all section-scoped elements.
   */
  xPct?: number;
  /**
   * Element width as a fraction of the section/frame width (0–1).
   * Present on all section-scoped elements.
   */
  widthPct?: number;
  /**
   * Optional mobile-viewport overrides (≤ 767px).
   * visible:false hides the element on mobile.
   * x/y/width/height override the element's position on mobile.
   */
  mobile?: MobileOverride;
  desktop?: DesktopOverride;
}

export interface RectangleElement extends FreeElementBase {
  type: "rectangle";
  fill: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
}

export interface TextElement extends FreeElementBase {
  type: "text";
  content: string;
  fontSize: number;
  fontWeight: string;
  color: string;
  textAlign: "left" | "center" | "right";
  lineHeight: number;
}

export interface ImageElement extends FreeElementBase {
  type: "image";
  src: string;
  alt: string;
  objectFit: "cover" | "contain" | "fill";
  borderRadius: number;
}

export interface ButtonElement extends FreeElementBase {
  type: "button";
  label: string;
  fill: string;
  textColor: string;
  borderRadius: number;
  fontSize: number;
  fontWeight: string;
  href: string;
  borderColor: string;
  borderWidth: number;
}

export type FreeElement =
  | RectangleElement
  | TextElement
  | ImageElement
  | ButtonElement;

// ─── Version 3 source (sections + free elements) ──────────────────────────────

export interface CanvasPageSource {
  version: 3;
  sections: PageSectionInstance[];
  elements: FreeElement[];
}

// ─── Page document ────────────────────────────────────────────────────────────

export interface PageDocument {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  source: StructuredPageSource | CanvasPageSource;
  createdAt: string;
  updatedAt: string;
}

export interface PageSummary {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePageInput {
  title?: string;
  slug?: string;
}

export interface UpdatePageMetadataInput {
  title?: string;
  slug?: string;
  status?: PageStatus;
}

export interface SavePageContentInput {
  source: StructuredPageSource | CanvasPageSource;
}

// ─── Source helpers ───────────────────────────────────────────────────────────

export function getSourceSections(
  source: StructuredPageSource | CanvasPageSource,
): PageSectionInstance[] {
  return source.sections ?? [];
}

export function getSourceElements(
  source: StructuredPageSource | CanvasPageSource,
): FreeElement[] {
  if (source.version === 3) return source.elements;
  return [];
}

export function toV3Source(
  source: StructuredPageSource | CanvasPageSource,
): CanvasPageSource {
  if (source.version === 3) return source;
  return { version: 3, sections: source.sections, elements: [] };
}
