export type PageStatus = "draft" | "published";

export type SectionTypeId =
  | "navbar"
  | "hero"
  | "logoStrip"
  | "featureGrid"
  | "testimonial"
  | "ctaBand"
  | "footer"
  | "custom";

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

export type FreeElementType = "rectangle" | "text" | "image" | "button" | "vector";

export type ElementClipShape =
  | "none"
  | "circle"
  | "ellipse"
  | "diamond"
  | "diagonal-right"
  | "diagonal-left"
  | "bevel"
  | "blob";

export type ElementBlendMode =
  | "normal"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "hard-light"
  | "soft-light"
  | "difference"
  | "exclusion"
  | "hue"
  | "saturation"
  | "color"
  | "luminosity";

export type InteractionTrigger = "click" | "hover" | "scroll-into-view" | "page-load" | "scroll-parallax";

export type AnimationEffect =
  | "fade-in"
  | "slide-up"
  | "slide-down"
  | "slide-left"
  | "slide-right"
  | "scale-up"
  | "bounce"
  | "pulse";

export type InteractionEasing = "ease" | "ease-in" | "ease-out" | "ease-in-out" | "linear";

export interface ElementInteraction {
  id?: string;
  trigger: InteractionTrigger;
  // Navigate action (existing)
  action?: "navigate";
  targetPageId?: string;
  targetSlug?: string;
  transition?: "none" | "fade";
  // Animation
  effect?: AnimationEffect;
  duration?: number;   // seconds, default 0.5
  delay?: number;      // seconds, default 0
  easing?: InteractionEasing;
  distance?: number;       // slide distance in px, default 48
  scale?: number;          // scale-up start value, default 0.85
  // Behaviour modifiers
  loop?: boolean;          // loop animation infinitely
  reverseOnLeave?: boolean; // hover only: reverse animation on mouse-leave
  stagger?: number;        // auto-stagger: extra delay per sorted sibling (seconds)
  // Parallax (scroll-parallax trigger only)
  parallaxSpeed?: number;  // multiplier: 0=fixed, 0.5=half speed, 1=normal, negative=opposite
  parallaxAxis?: "x" | "y";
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

export type ResponsiveViewport = "desktop" | "tablet" | "mobile";

export interface ResponsiveElementOverride {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  xPct?: number;
  widthPct?: number;
  visible?: boolean;
  opacity?: number;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
  textColor?: string;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  fontFamily?: string;
  letterSpacing?: number;
  paragraphSpacing?: number;
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through";
  fill?: string;
  fillOpacity?: number;
  borderRadius?: number;
  borderWidth?: number;
  borderColor?: string;
  objectFit?: "cover" | "contain" | "fill";
  objectPosition?: string;
  backgroundImageUrl?: string;
  backgroundImageFit?: "cover" | "contain" | "100% 100%";
  backgroundImagePosition?: string;
  rotation?: number;
  clipShape?: ElementClipShape;
  customClipPath?: string;
  boxShadow?: string;
  filterBlur?: number;
  backdropBlur?: number;
  mixBlendMode?: ElementBlendMode;
}

export type ResponsiveOverrides = Partial<
  Record<ResponsiveViewport, ResponsiveElementOverride>
>;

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
  locked?: boolean;
  rotation?: number;
  clipShape?: ElementClipShape;
  customClipPath?: string;
  boxShadow?: string;
  filterBlur?: number;
  backdropBlur?: number;
  mixBlendMode?: ElementBlendMode;
  /** Clip this layer to another layer's rectangular bounds, Figma-style mask target. */
  maskElementId?: string;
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
  responsive?: ResponsiveOverrides;
}

export interface RectangleElement extends FreeElementBase {
  type: "rectangle";
  fill: string;
  fillOpacity?: number;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  backgroundImageUrl?: string;
  backgroundImageFit?: "cover" | "contain" | "100% 100%";
  backgroundImagePosition?: string;
}

export interface TextElement extends FreeElementBase {
  type: "text";
  content: string;
  href?: string;
  fontFamily?: string;
  fontSize: number;
  fontWeight: string;
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through";
  textTransform?: "none" | "uppercase" | "lowercase" | "capitalize";
  letterSpacing?: number;
  paragraphSpacing?: number;
  color: string;
  textAlign: "left" | "center" | "right";
  lineHeight: number;
}

export interface ImageElement extends FreeElementBase {
  type: "image";
  src: string;
  alt: string;
  objectFit: "cover" | "contain" | "fill";
  objectPosition?: string;
  borderRadius: number;
}

export interface ButtonElement extends FreeElementBase {
  type: "button";
  label: string;
  fill: string;
  fillOpacity?: number;
  textColor: string;
  borderRadius: number;
  fontFamily?: string;
  fontSize: number;
  fontWeight: string;
  fontStyle?: "normal" | "italic";
  textDecoration?: "none" | "underline" | "line-through";
  letterSpacing?: number;
  href: string;
  borderColor: string;
  borderWidth: number;
}

export interface VectorElement extends FreeElementBase {
  type: "vector";
  fill: string;
  fillOpacity?: number;
  borderColor: string;
  borderWidth: number;
  points: Array<{ x: number; y: number }>;
  closed: boolean;
}

export type FreeElement =
  | RectangleElement
  | TextElement
  | ImageElement
  | ButtonElement
  | VectorElement;

// ─── Version 3 source (sections + free elements) ──────────────────────────────

export interface CanvasPageSource {
  version: 3;
  sections: PageSectionInstance[];
  elements: FreeElement[];
  /** Custom CSS injected into the page <style> on public render. */
  customCss?: string;
  /** Custom JS injected into the page <script> on public render. */
  customJs?: string;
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
