import { getSectionDefinition } from "./section-registry";
import type {
  ButtonElement,
  CanvasPageSource,
  FreeElement,
  FreeElementType,
  ImageElement,
  PageSectionInstance,
  RectangleElement,
  SectionTypeId,
  TextElement,
} from "./types";

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `el-${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
}

export function createEmptyPageSource(): CanvasPageSource {
  return { version: 3, sections: [], elements: [] };
}

export function createSectionInstance(
  type: SectionTypeId,
  props: Record<string, unknown> = {},
): PageSectionInstance {
  const definition = getSectionDefinition(type);
  return {
    id: createId(),
    type,
    props: { ...definition.defaultProps, ...props },
  };
}

// ─── Free element factories ───────────────────────────────────────────────────

function baseElement(
  type: FreeElementType,
  x: number,
  y: number,
  width: number,
  height: number,
): Omit<FreeElement, "type"> & { type: FreeElementType } {
  return {
    id: createId(),
    type,
    name: type.charAt(0).toUpperCase() + type.slice(1),
    x,
    y,
    width,
    height,
    zIndex: 1,
    opacity: 1,
    interactions: [],
  };
}

export function createRectangleElement(
  x: number,
  y: number,
  width: number,
  height: number,
): RectangleElement {
  return {
    ...(baseElement("rectangle", x, y, width, height) as unknown as Omit<RectangleElement, "type">),
    type: "rectangle",
    fill: "#e2e8f0",
    borderColor: "#94a3b8",
    borderWidth: 0,
    borderRadius: 8,
  };
}

export function createTextElement(
  x: number,
  y: number,
  width: number,
  height: number,
): TextElement {
  return {
    ...(baseElement("text", x, y, width, height) as unknown as Omit<TextElement, "type">),
    type: "text",
    name: "Text",
    content: "Type something",
    fontSize: 16,
    fontWeight: "normal",
    color: "#0f172a",
    textAlign: "left",
    lineHeight: 1.5,
  };
}

export function createImageElement(
  x: number,
  y: number,
  width: number,
  height: number,
): ImageElement {
  return {
    ...(baseElement("image", x, y, width, height) as unknown as Omit<ImageElement, "type">),
    type: "image",
    name: "Image",
    src: "",
    alt: "",
    objectFit: "cover",
    borderRadius: 8,
  };
}

export function createButtonElement(
  x: number,
  y: number,
  width: number,
  height: number,
): ButtonElement {
  return {
    ...(baseElement("button", x, y, width, height) as unknown as Omit<ButtonElement, "type">),
    type: "button",
    name: "Button",
    label: "Click me",
    fill: "#1d4ed8",
    textColor: "#ffffff",
    borderRadius: 99,
    fontSize: 14,
    fontWeight: "semibold",
    href: "#",
    borderColor: "transparent",
    borderWidth: 0,
  };
}

export function createElement(
  type: FreeElementType,
  x: number,
  y: number,
  width: number,
  height: number,
): FreeElement {
  switch (type) {
    case "rectangle": return createRectangleElement(x, y, width, height);
    case "text": return createTextElement(x, y, width, height);
    case "image": return createImageElement(x, y, width, height);
    case "button": return createButtonElement(x, y, width, height);
  }
}

// ─── Navbar seed elements ─────────────────────────────────────────────────────
// When a Navbar section is inserted, call this to create the starter desktop
// elements (logo, nav links, CTA button) scoped to that section.
// All elements are marked mobile.visible = false so they hide on ≤ 767px —
// the NavbarSection hamburger dropdown handles mobile navigation instead.

export function createNavbarSeedElements(
  sectionId: string,
  containerWidth: number,
): FreeElement[] {
  const navH  = 72;          // default navbar height
  const pxLeft  = 24;         // left padding matches NAVBAR_DEFAULTS.paddingX
  const pxRight = 24;

  // ── Logo ──────────────────────────────────────────────────────────────────
  const logoW = 110;
  const logoH = 36;
  const logoX = pxLeft;
  const logoY = Math.round((navH - logoH) / 2);
  const logo: FreeElement = {
    ...createTextElement(logoX, logoY, logoW, logoH),
    name:       "Logo",
    content:    "Brand",
    fontSize:   20,
    fontWeight: "semibold",
    color:      "#ffffff",
    sectionId,
    xPct:       logoX / containerWidth,
    widthPct:   logoW / containerWidth,
    mobile:     { visible: false },
  };

  // ── Nav links — centred in the bar ────────────────────────────────────────
  const linkLabels = ["Home", "About", "Services"];
  const linkW = 80;
  const linkH = 32;
  const linkY = Math.round((navH - linkH) / 2);
  // Spread three links symmetrically around the centre
  const centreX   = containerWidth / 2;
  const linkGap   = 20;
  const totalLinkW = linkLabels.length * linkW + (linkLabels.length - 1) * linkGap;
  const linkStartX = Math.round(centreX - totalLinkW / 2);

  const navLinks: FreeElement[] = linkLabels.map((label, i) => {
    const lx = linkStartX + i * (linkW + linkGap);
    return {
      ...createTextElement(lx, linkY, linkW, linkH),
      name:       label,
      content:    label,
      fontSize:   14,
      fontWeight: "medium",
      color:      "#94a3b8",
      textAlign:  "center" as const,
      sectionId,
      xPct:       lx / containerWidth,
      widthPct:   linkW / containerWidth,
      mobile:     { visible: false },
    };
  });

  // ── CTA button — flush right ──────────────────────────────────────────────
  const ctaW = 138;
  const ctaH = 40;
  const ctaX = containerWidth - pxRight - ctaW;
  const ctaY = Math.round((navH - ctaH) / 2);
  const cta: FreeElement = {
    ...createButtonElement(ctaX, ctaY, ctaW, ctaH),
    name:       "CTA Button",
    label:      "Get started",
    fill:       "#3b82f6",
    textColor:  "#ffffff",
    borderRadius: 99,
    fontSize:   14,
    fontWeight: "semibold",
    sectionId,
    xPct:       ctaX / containerWidth,
    widthPct:   ctaW / containerWidth,
    mobile:     { visible: false },
  };

  return [logo, ...navLinks, cta];
}

export type NavbarMobileBarItemKind =
  | "logo"
  | "text"
  | "button"
  | "image"
  | "shape";

export function createNavbarMobileBarElement(
  sectionId: string,
  kind: NavbarMobileBarItemKind,
  containerWidth: number,
): FreeElement {
  const mobileWidth = Math.max(320, containerWidth);

  const shared = {
    sectionId,
    desktop: { visible: false },
    mobile: { visible: true },
  };

  if (kind === "logo") {
    const x = 20;
    const y = 18;
    const width = 132;
    const height = 36;
    return {
      ...createTextElement(x, y, width, height),
      ...shared,
      name: "Mobile Logo",
      content: "Brand",
      fontSize: 22,
      fontWeight: "semibold",
      color: "#ffffff",
      xPct: x / mobileWidth,
      widthPct: width / mobileWidth,
    };
  }

  if (kind === "text") {
    const x = 20;
    const y = 23;
    const width = 110;
    const height = 26;
    return {
      ...createTextElement(x, y, width, height),
      ...shared,
      name: "Mobile Text",
      content: "Menu",
      fontSize: 16,
      fontWeight: "medium",
      color: "#ffffff",
      xPct: x / mobileWidth,
      widthPct: width / mobileWidth,
    };
  }

  if (kind === "button") {
    const x = 140;
    const y = 18;
    const width = 96;
    const height = 36;
    return {
      ...createButtonElement(x, y, width, height),
      ...shared,
      name: "Mobile Button",
      label: "Action",
      fill: "#2563eb",
      textColor: "#ffffff",
      borderRadius: 999,
      fontSize: 13,
      fontWeight: "semibold",
      xPct: x / mobileWidth,
      widthPct: width / mobileWidth,
    };
  }

  if (kind === "image") {
    const x = 20;
    const y = 16;
    const width = 40;
    const height = 40;
    return {
      ...createImageElement(x, y, width, height),
      ...shared,
      name: "Mobile Image",
      borderRadius: 999,
      xPct: x / mobileWidth,
      widthPct: width / mobileWidth,
    };
  }

  const x = 20;
  const y = 22;
  const width = 84;
  const height = 28;
  return {
    ...createRectangleElement(x, y, width, height),
    ...shared,
    name: "Mobile Shape",
    fill: "rgba(255,255,255,0.16)",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    xPct: x / mobileWidth,
    widthPct: width / mobileWidth,
  };
}
