import { getSectionDefinition } from "./section-registry";
import type {
  ButtonElement,
  CanvasPageSource,
  ElementInteraction,
  FreeElement,
  FreeElementType,
  ImageElement,
  PageSectionInstance,
  RectangleElement,
  SectionTypeId,
  TextElement,
  VectorElement,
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
    locked: false,
    rotation: 0,
    clipShape: "none",
    customClipPath: "",
    boxShadow: "",
    filterBlur: 0,
    backdropBlur: 0,
    mixBlendMode: "normal",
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
    fillOpacity: 1,
    borderColor: "#94a3b8",
    borderWidth: 0,
    borderRadius: 8,
    backgroundImageUrl: "",
    backgroundImageFit: "cover",
    backgroundImagePosition: "center",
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
    fontFamily: "Inter, Arial, sans-serif",
    fontSize: 16,
    fontWeight: "normal",
    fontStyle: "normal",
    textDecoration: "none",
    textTransform: "none",
    letterSpacing: 0,
    paragraphSpacing: 0,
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
    objectPosition: "center",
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
    fillOpacity: 1,
    textColor: "#ffffff",
    borderRadius: 99,
    fontFamily: "Inter, Arial, sans-serif",
    fontSize: 14,
    fontWeight: "semibold",
    fontStyle: "normal",
    textDecoration: "none",
    letterSpacing: 0,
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
    case "vector": return createVectorElement(x, y, width, height);
  }
}

export function createVectorElement(
  x: number,
  y: number,
  width: number,
  height: number,
  points: Array<{ x: number; y: number }> = [
    { x: 0.12, y: 0.18 },
    { x: 0.86, y: 0.1 },
    { x: 0.94, y: 0.72 },
    { x: 0.42, y: 0.94 },
    { x: 0.08, y: 0.58 },
  ],
): VectorElement {
  return {
    ...(baseElement("vector", x, y, width, height) as unknown as Omit<VectorElement, "type">),
    type: "vector",
    name: "Vector",
    fill: "#e2e8f0",
    fillOpacity: 1,
    borderColor: "#64748b",
    borderWidth: 1,
    points,
    closed: true,
  };
}

export type NavbarSeedLink = {
  label: string;
  href?: string;
};

export type NavbarSeedConfig = {
  brandHref?: string;
  brandLabel?: string;
  ctaHref?: string;
  ctaLabel?: string;
  links?: NavbarSeedLink[];
};

export type HeroSeedPreset =
  | "split"
  | "centered"
  | "background"
  | "product"
  | "editorial";

export type HeroSeedConfig = {
  preset?: HeroSeedPreset;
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

export type EditableSectionItemKind = "text" | "button" | "image" | "shape";

function normalizeHref(value: string | undefined, fallback = "#") {
  const next = value?.trim();
  return next && next.length > 0 ? next : fallback;
}

function normalizeLabel(value: string | undefined, fallback: string) {
  const next = value?.trim();
  return next && next.length > 0 ? next : fallback;
}

function createTextHrefInteraction(href: string): ElementInteraction[] {
  if (!href.startsWith("/")) return [];

  const targetSlug = href === "/" ? "home" : href.replace(/^\/+/, "");

  return [{
    trigger: "click",
    action: "navigate",
    targetPageId: "",
    targetSlug: targetSlug || "home",
    transition: "none",
  }];
}

function sectionText(
  sectionId: string,
  containerWidth: number,
  name: string,
  content: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<TextElement> = {},
): TextElement {
  return {
    ...createTextElement(x, y, width, height),
    name,
    content,
    sectionId,
    xPct: x / containerWidth,
    widthPct: width / containerWidth,
    ...options,
  };
}

function sectionButton(
  sectionId: string,
  containerWidth: number,
  name: string,
  label: string,
  href: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<ButtonElement> = {},
): ButtonElement {
  return {
    ...createButtonElement(x, y, width, height),
    name,
    label,
    href: normalizeHref(href),
    sectionId,
    xPct: x / containerWidth,
    widthPct: width / containerWidth,
    ...options,
  };
}

function sectionRect(
  sectionId: string,
  containerWidth: number,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  options: Partial<RectangleElement> = {},
): RectangleElement {
  return {
    ...createRectangleElement(x, y, width, height),
    name,
    sectionId,
    xPct: x / containerWidth,
    widthPct: width / containerWidth,
    ...options,
  };
}

export function createEditableSectionQuickAddElement(
  sectionId: string,
  containerWidth: number,
  kind: EditableSectionItemKind,
  count: number,
): FreeElement {
  const offset = count * 18;
  if (kind === "text") {
    return sectionText(
      sectionId,
      containerWidth,
      `Section text ${count + 1}`,
      "Edit this text",
      96,
      96 + offset,
      420,
      64,
      {
        fontSize: 32,
        fontWeight: "semibold",
        color: "#0f172a",
        lineHeight: 1.15,
        responsive: {
          tablet: { xPct: 0.07, widthPct: 0.72, y: 82 + offset, fontSize: 28 },
          mobile: { xPct: 0.06, widthPct: 0.88, y: 64 + offset, fontSize: 24 },
        },
      },
    );
  }

  if (kind === "button") {
    return sectionButton(
      sectionId,
      containerWidth,
      `Section button ${count + 1}`,
      "Call to action",
      "#",
      96,
      260 + offset,
      156,
      48,
      {
        fill: "#2563eb",
        textColor: "#ffffff",
        borderRadius: 999,
        fontSize: 15,
        fontWeight: "semibold",
        borderColor: "transparent",
        borderWidth: 0,
        responsive: {
          tablet: { xPct: 0.07, y: 242 + offset, widthPct: 0.22 },
          mobile: { xPct: 0.06, y: 220 + offset, widthPct: 0.52 },
        },
      },
    );
  }

  if (kind === "image") {
    const x = containerWidth - 540;
    return {
      ...createImageElement(x, 92 + offset, 444, 300),
      name: `Section image ${count + 1}`,
      src: "",
      alt: "",
      objectFit: "cover",
      borderRadius: 24,
      sectionId,
      xPct: x / containerWidth,
      widthPct: 444 / containerWidth,
      responsive: {
        tablet: { xPct: 0.53, y: 96 + offset, widthPct: 0.38, height: 240 },
        mobile: { xPct: 0.06, y: 330 + offset, widthPct: 0.88, height: 220 },
      },
    } as ImageElement;
  }

  return sectionRect(
    sectionId,
    containerWidth,
    `Section shape ${count + 1}`,
    containerWidth - 420,
    72 + offset,
    220,
    220,
    {
      fill: "#dbeafe",
      borderColor: "transparent",
      borderWidth: 0,
      borderRadius: 36,
      opacity: 0.7,
      responsive: {
        tablet: { xPct: 0.66, y: 68 + offset, widthPct: 0.24, height: 180, opacity: 0.55 },
        mobile: { xPct: 0.58, y: 42 + offset, widthPct: 0.32, height: 110, opacity: 0.45 },
      },
    },
  );
}

export function createSectionSeedElements(
  section: PageSectionInstance,
  containerWidth: number,
): FreeElement[] {
  const props = section.props;
  const sectionId = section.id;
  const textDark = "#0f172a";
  const textMuted = "#64748b";
  const textLight = "#f8fafc";
  const textLightMuted = "#cbd5e1";

  if (section.type === "navbar") {
    return createNavbarSeedElements(sectionId, containerWidth, {
      brandHref: "/",
      brandLabel: readSectionString(props, "brand", "Brand"),
      ctaHref: readSectionString(props, "ctaHref", "#"),
      ctaLabel: readSectionString(props, "ctaLabel", "Get started"),
    });
  }

  if (section.type === "hero") {
    return createHeroSeedElements(sectionId, containerWidth, {
      eyebrow: readSectionString(props, "eyebrow", "New release"),
      heading: readSectionString(props, "heading", "Build a hero section that feels composed, not boxed in."),
      body: readSectionString(props, "body", "Use real editable layers for text, actions, images, and shapes, then refine each viewport intentionally."),
      primaryLabel: readSectionString(props, "primaryLabel", "Get started"),
      primaryHref: readSectionString(props, "primaryHref", "#"),
      secondaryLabel: readSectionString(props, "secondaryLabel", "See examples"),
      secondaryHref: readSectionString(props, "secondaryHref", "#"),
      imageUrl: readSectionString(props, "imageUrl", ""),
      imageAlt: readSectionString(props, "imageAlt", "Hero image"),
    });
  }

  if (section.type === "logoStrip") {
    const logoNames = [
      readSectionString(props, "logoOne", "Northstar"),
      readSectionString(props, "logoTwo", "Meridian"),
      readSectionString(props, "logoThree", "Atlas"),
      readSectionString(props, "logoFour", "Verve"),
      readSectionString(props, "logoFive", "Summit"),
    ];
    const logoWidth = 196;
    const gap = 20;
    const startX = Math.round((containerWidth - logoNames.length * logoWidth - (logoNames.length - 1) * gap) / 2);
    return [
      sectionText(sectionId, containerWidth, "Eyebrow", readSectionString(props, "eyebrow", "Used by fast-moving teams"), 92, 58, 320, 28, {
        color: textMuted,
        fontSize: 13,
        fontWeight: "semibold",
        textTransform: "uppercase",
        letterSpacing: 2.5,
      }),
      sectionText(sectionId, containerWidth, "Heading", readSectionString(props, "heading", "Built for sites that need polish without chaos."), 92, 102, 700, 42, {
        color: textDark,
        fontSize: 28,
        fontWeight: "semibold",
        lineHeight: 1.2,
      }),
      ...logoNames.flatMap((logo, index) => {
        const x = startX + index * (logoWidth + gap);
        return [
          sectionRect(sectionId, containerWidth, `Logo ${index + 1} card`, x, 184, logoWidth, 76, {
            fill: "#ffffff",
            borderColor: "#e2e8f0",
            borderWidth: 1,
            borderRadius: 18,
          }),
          sectionText(sectionId, containerWidth, `Logo ${index + 1}`, logo, x + 18, 211, logoWidth - 36, 24, {
            color: textMuted,
            fontSize: 13,
            fontWeight: "semibold",
            textAlign: "center",
            textTransform: "uppercase",
            letterSpacing: 2,
          }),
        ];
      }),
    ];
  }

  if (section.type === "featureGrid") {
    const dark = props.theme === "dark";
    const headingColor = dark ? textLight : textDark;
    const bodyColor = dark ? textLightMuted : textMuted;
    const cardFill = dark ? "rgba(255,255,255,0.06)" : "#f8fafc";
    const cardBorder = dark ? "rgba(255,255,255,0.12)" : "#e2e8f0";
    const cardY = 370;
    const cardW = 382;
    const cardGap = 25;
    const cardStartX = 92;
    const cards = [
      [readSectionString(props, "cardOneTitle", "Instant clarity"), readSectionString(props, "cardOneBody", "Top-level sections make the page readable, editable, and easy to rearrange.")],
      [readSectionString(props, "cardTwoTitle", "Preview everywhere"), readSectionString(props, "cardTwoBody", "Desktop, tablet, and mobile views stay one click away while editing the same page.")],
      [readSectionString(props, "cardThreeTitle", "A calmer editor"), readSectionString(props, "cardThreeBody", "The canvas leads, with the inspector and layers panel supporting the work instead of dominating it.")],
    ];
    return [
      sectionText(sectionId, containerWidth, "Eyebrow", readSectionString(props, "eyebrow", "Why teams switch"), 92, 82, 260, 28, {
        color: dark ? "#94a3b8" : "#2563eb",
        fontSize: 13,
        fontWeight: "semibold",
        textTransform: "uppercase",
        letterSpacing: 2.5,
      }),
      sectionText(sectionId, containerWidth, "Heading", readSectionString(props, "heading", "Structure and speed in the same workspace."), 92, 132, 770, 120, {
        color: headingColor,
        fontSize: 52,
        fontWeight: "bold",
        lineHeight: 1.08,
        responsive: {
          tablet: { xPct: 0.07, widthPct: 0.78, y: 106, fontSize: 44 },
          mobile: { xPct: 0.06, widthPct: 0.88, y: 92, height: 126, fontSize: 34 },
        },
      }),
      sectionText(sectionId, containerWidth, "Body", readSectionString(props, "body", "Arrange polished sections on the canvas, keep the public runtime real, and stay ready for a deeper component system as the product grows."), 92, 270, 720, 72, {
        color: bodyColor,
        fontSize: 18,
        lineHeight: 1.55,
      }),
      ...cards.flatMap(([title, body], index) => {
        const x = cardStartX + index * (cardW + cardGap);
        return [
          sectionRect(sectionId, containerWidth, `Card ${index + 1}`, x, cardY, cardW, 170, {
            fill: cardFill,
            borderColor: cardBorder,
            borderWidth: 1,
            borderRadius: 24,
            boxShadow: dark ? "" : "0 24px 80px rgba(15,23,42,0.08)",
          }),
          sectionText(sectionId, containerWidth, `Card ${index + 1} title`, title, x + 28, cardY + 30, cardW - 56, 36, {
            color: headingColor,
            fontSize: 22,
            fontWeight: "semibold",
          }),
          sectionText(sectionId, containerWidth, `Card ${index + 1} body`, body, x + 28, cardY + 78, cardW - 56, 72, {
            color: bodyColor,
            fontSize: 15,
            lineHeight: 1.55,
          }),
        ];
      }),
    ];
  }

  if (section.type === "testimonial") {
    const dark = props.theme === "dark";
    const headingColor = dark ? textLight : textDark;
    const bodyColor = dark ? textLightMuted : textMuted;
    return [
      sectionRect(sectionId, containerWidth, "Quote card", 260, 58, 920, 310, {
        fill: dark ? "rgba(255,255,255,0.06)" : "#ffffff",
        borderColor: dark ? "rgba(255,255,255,0.12)" : "#e2e8f0",
        borderWidth: 1,
        borderRadius: 28,
        boxShadow: dark ? "" : "0 24px 90px rgba(15,23,42,0.08)",
      }),
      sectionText(sectionId, containerWidth, "Eyebrow", readSectionString(props, "eyebrow", "Client voice"), 318, 106, 220, 26, {
        color: dark ? "#94a3b8" : "#2563eb",
        fontSize: 13,
        fontWeight: "semibold",
        textTransform: "uppercase",
        letterSpacing: 2.5,
      }),
      sectionText(sectionId, containerWidth, "Quote", `"${readSectionString(props, "quote", "This feels closer to arranging a product in space than wrestling with a traditional CMS.")}"`, 318, 158, 805, 118, {
        color: headingColor,
        fontSize: 34,
        fontWeight: "medium",
        lineHeight: 1.45,
      }),
      sectionText(sectionId, containerWidth, "Name", readSectionString(props, "name", "Avery Stone"), 318, 298, 280, 28, {
        color: headingColor,
        fontSize: 16,
        fontWeight: "semibold",
      }),
      sectionText(sectionId, containerWidth, "Role", readSectionString(props, "role", "Creative Director, Meridian"), 318, 328, 360, 24, {
        color: bodyColor,
        fontSize: 14,
      }),
    ];
  }

  if (section.type === "ctaBand") {
    return [
      sectionText(sectionId, containerWidth, "Heading", readSectionString(props, "heading", "Bring the next page to life in minutes."), 320, 72, 800, 112, {
        color: textLight,
        fontSize: 52,
        fontWeight: "bold",
        textAlign: "center",
        lineHeight: 1.1,
      }),
      sectionText(sectionId, containerWidth, "Body", readSectionString(props, "body", "Insert a polished section, tune the message, and keep moving without losing the calm of the canvas."), 380, 198, 680, 72, {
        color: "#e0e7ff",
        fontSize: 18,
        textAlign: "center",
        lineHeight: 1.55,
      }),
      sectionButton(sectionId, containerWidth, "CTA button", readSectionString(props, "buttonLabel", "Create a page"), readSectionString(props, "buttonHref", "#"), 630, 296, 180, 50, {
        fill: "#ffffff",
        textColor: textDark,
        borderRadius: 999,
        fontSize: 15,
        fontWeight: "semibold",
      }),
    ];
  }

  if (section.type === "footer") {
    const dark = props.theme !== "light";
    const headingColor = dark ? textLight : textDark;
    const bodyColor = dark ? textLightMuted : textMuted;
    const links = [
      [readSectionString(props, "linkOneLabel", "Privacy"), readSectionString(props, "linkOneHref", "/privacy")],
      [readSectionString(props, "linkTwoLabel", "Terms"), readSectionString(props, "linkTwoHref", "/terms")],
      [readSectionString(props, "linkThreeLabel", "Contact"), readSectionString(props, "linkThreeHref", "/contact")],
    ];
    return [
      sectionText(sectionId, containerWidth, "Brand", readSectionString(props, "brand", "Northstar"), 92, 58, 280, 32, {
        color: headingColor,
        fontSize: 22,
        fontWeight: "semibold",
      }),
      sectionText(sectionId, containerWidth, "Body", readSectionString(props, "body", "A page builder designed around real runtime output and a calmer editing flow."), 92, 110, 620, 72, {
        color: bodyColor,
        fontSize: 15,
        lineHeight: 1.55,
      }),
      ...links.map(([label, href], index) =>
        sectionText(sectionId, containerWidth, `Footer link ${index + 1}`, label, 920 + index * 132, 142, 100, 26, {
          href,
          color: bodyColor,
          fontSize: 14,
          interactions: createTextHrefInteraction(href),
        }),
      ),
    ];
  }

  return [
    sectionText(sectionId, containerWidth, "Heading", readSectionString(props, "sectionTitle", "Custom section"), 96, 96, 560, 72, {
      color: textDark,
      fontSize: 44,
      fontWeight: "bold",
      lineHeight: 1.1,
      responsive: {
        tablet: { xPct: 0.07, widthPct: 0.72, y: 84, fontSize: 38 },
        mobile: { xPct: 0.06, widthPct: 0.88, y: 72, height: 92, fontSize: 32 },
      },
    }),
    sectionText(sectionId, containerWidth, "Body", "Add text, buttons, images, and shapes to make this section yours.", 96, 188, 520, 64, {
      color: textMuted,
      fontSize: 18,
      lineHeight: 1.5,
      responsive: {
        tablet: { xPct: 0.07, widthPct: 0.68, y: 178 },
        mobile: { xPct: 0.06, widthPct: 0.88, y: 178, height: 80, fontSize: 16 },
      },
    }),
    sectionRect(sectionId, containerWidth, "Accent shape", 870, 82, 340, 260, {
      fill: "#dbeafe",
      borderColor: "transparent",
      borderRadius: 36,
      opacity: 0.8,
      responsive: {
        tablet: { xPct: 0.58, y: 88, widthPct: 0.32, height: 220 },
        mobile: { xPct: 0.16, y: 292, widthPct: 0.68, height: 150 },
      },
    }),
  ];
}

function readSectionString(
  props: Record<string, unknown>,
  key: string,
  fallback: string,
) {
  const value = props[key];
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

// ─── Navbar seed elements ─────────────────────────────────────────────────────
// When a Navbar section is inserted, call this to create the starter desktop
// elements (logo, nav links, CTA button) scoped to that section.
// All elements are marked mobile.visible = false so they hide on ≤ 767px —
// the NavbarSection hamburger dropdown handles mobile navigation instead.

export function createNavbarSeedElements(
  sectionId: string,
  containerWidth: number,
  config: NavbarSeedConfig = {},
): FreeElement[] {
  const navH  = 72;          // default navbar height
  const pxLeft  = 24;         // left padding matches NAVBAR_DEFAULTS.paddingX
  const pxRight = 24;
  const brandLabel = normalizeLabel(config.brandLabel, "Brand");
  const brandHref = normalizeHref(config.brandHref, "/");
  const filteredLinks = config.links?.filter((link) => link.label.trim().length > 0) ?? [];
  const links = filteredLinks.length > 0
    ? filteredLinks
    : [
        { label: "Home", href: "/" },
        { label: "About", href: "/about" },
        { label: "Services", href: "/services" },
      ];
  const ctaLabel = normalizeLabel(config.ctaLabel, "Get started");
  const ctaHref = normalizeHref(config.ctaHref);

  // ── Logo ──────────────────────────────────────────────────────────────────
  const logoW = 110;
  const logoH = 36;
  const logoX = pxLeft;
  const logoY = Math.round((navH - logoH) / 2);
  const logo: FreeElement = {
    ...createTextElement(logoX, logoY, logoW, logoH),
    name:       "Logo",
    content:    brandLabel,
    href:       brandHref,
    fontSize:   20,
    fontWeight: "semibold",
    color:      "#ffffff",
    interactions: createTextHrefInteraction(brandHref),
    sectionId,
    xPct:       logoX / containerWidth,
    widthPct:   logoW / containerWidth,
    mobile:     { visible: false },
  };

  // ── Nav links — centred in the bar ────────────────────────────────────────
  const linkW = 80;
  const linkH = 32;
  const linkY = Math.round((navH - linkH) / 2);
  // Spread three links symmetrically around the centre
  const centreX   = containerWidth / 2;
  const linkGap   = 20;
  const totalLinkW = links.length * linkW + (Math.max(links.length - 1, 0)) * linkGap;
  const linkStartX = Math.round(centreX - totalLinkW / 2);

  const navLinks: FreeElement[] = links.map((link, i) => {
    const lx = linkStartX + i * (linkW + linkGap);
    const href = normalizeHref(link.href);
    return {
      ...createTextElement(lx, linkY, linkW, linkH),
      name:       link.label,
      content:    link.label,
      href,
      fontSize:   14,
      fontWeight: "medium",
      color:      "#94a3b8",
      textAlign:  "center" as const,
      interactions: createTextHrefInteraction(href),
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
    label:      ctaLabel,
    href:       ctaHref,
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

export function createHeroSeedElements(
  sectionId: string,
  containerWidth: number,
  config: HeroSeedConfig = {},
): FreeElement[] {
  const preset = config.preset ?? "split";
  if (preset === "centered") {
    return createCenteredHeroSeedElements(sectionId, containerWidth, config);
  }
  if (preset === "background") {
    return createBackgroundHeroSeedElements(sectionId, containerWidth, config);
  }
  if (preset === "product") {
    return createProductHeroSeedElements(sectionId, containerWidth, config);
  }
  if (preset === "editorial") {
    return createEditorialHeroSeedElements(sectionId, containerWidth, config);
  }

  const eyebrowText = normalizeLabel(config.eyebrow, "New release");
  const headingText = normalizeLabel(
    config.heading,
    "Build a hero section that feels composed, not boxed in.",
  );
  const bodyText = normalizeLabel(
    config.body,
    "Use real editable layers for text, actions, images, and shapes, then refine each viewport intentionally.",
  );
  const primaryLabel = normalizeLabel(config.primaryLabel, "Get started");
  const primaryHref = normalizeHref(config.primaryHref);
  const secondaryLabel = normalizeLabel(config.secondaryLabel, "See examples");
  const secondaryHref = normalizeHref(config.secondaryHref);
  const imageUrl = normalizeHref(
    config.imageUrl,
    "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=80",
  );
  const imageAlt = normalizeLabel(config.imageAlt, "Workspace preview");

  const eyebrowX = 96;
  const headingX = 96;
  const bodyX = 96;
  const primaryX = 96;
  const secondaryX = 258;
  const imageX = containerWidth - 620;

  const eyebrow: FreeElement = {
    ...createTextElement(eyebrowX, 92, 160, 28),
    name: "Eyebrow",
    content: eyebrowText,
    fontSize: 14,
    fontWeight: "semibold",
    color: "#93c5fd",
    textAlign: "left",
    lineHeight: 1.25,
    sectionId,
    xPct: eyebrowX / containerWidth,
    widthPct: 160 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.07,
        y: 72,
        widthPct: 0.42,
        fontSize: 13,
      },
      mobile: {
        xPct: 0.06,
        y: 52,
        widthPct: 0.54,
        fontSize: 12,
      },
    },
  };

  const heading: FreeElement = {
    ...createTextElement(headingX, 138, 560, 168),
    name: "Heading",
    content: headingText,
    fontSize: 64,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "left",
    lineHeight: 1.02,
    sectionId,
    xPct: headingX / containerWidth,
    widthPct: 560 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.07,
        y: 110,
        widthPct: 0.58,
        height: 150,
        fontSize: 48,
      },
      mobile: {
        xPct: 0.06,
        y: 88,
        widthPct: 0.88,
        height: 132,
        fontSize: 34,
        lineHeight: 1.06,
      },
    },
  };

  const body: FreeElement = {
    ...createTextElement(bodyX, 330, 500, 96),
    name: "Body",
    content: bodyText,
    fontSize: 18,
    fontWeight: "normal",
    color: "#cbd5e1",
    textAlign: "left",
    lineHeight: 1.6,
    sectionId,
    xPct: bodyX / containerWidth,
    widthPct: 500 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.07,
        y: 278,
        widthPct: 0.62,
        fontSize: 17,
      },
      mobile: {
        xPct: 0.06,
        y: 236,
        widthPct: 0.88,
        height: 110,
        fontSize: 16,
        lineHeight: 1.5,
      },
    },
  };

  const primary: FreeElement = {
    ...createButtonElement(primaryX, 458, 144, 46),
    name: "Primary CTA",
    label: primaryLabel,
    href: primaryHref,
    fill: "#3b82f6",
    textColor: "#ffffff",
    borderRadius: 999,
    fontSize: 15,
    fontWeight: "semibold",
    sectionId,
    xPct: primaryX / containerWidth,
    widthPct: 144 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.07,
        y: 404,
      },
      mobile: {
        xPct: 0.06,
        y: 372,
        widthPct: 0.42,
      },
    },
  };

  const secondary: FreeElement = {
    ...createButtonElement(secondaryX, 458, 164, 46),
    name: "Secondary CTA",
    label: secondaryLabel,
    href: secondaryHref,
    fill: "transparent",
    textColor: "#e2e8f0",
    borderRadius: 999,
    borderColor: "#475569",
    borderWidth: 1,
    fontSize: 15,
    fontWeight: "semibold",
    sectionId,
    xPct: secondaryX / containerWidth,
    widthPct: 164 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.28,
        y: 404,
      },
      mobile: {
        xPct: 0.52,
        y: 372,
        widthPct: 0.42,
      },
    },
  };

  const image: FreeElement = {
    ...createImageElement(imageX, 110, 524, 380),
    name: "Hero Image",
    src: imageUrl,
    alt: imageAlt,
    objectFit: "cover",
    borderRadius: 28,
    sectionId,
    xPct: imageX / containerWidth,
    widthPct: 524 / containerWidth,
    responsive: {
      tablet: {
        xPct: 0.64,
        y: 136,
        widthPct: 0.29,
        height: 250,
        borderRadius: 24,
      },
      mobile: {
        xPct: 0.06,
        y: 448,
        widthPct: 0.88,
        height: 210,
        borderRadius: 22,
      },
    },
  };

  return [eyebrow, heading, body, primary, secondary, image];
}

function createCenteredHeroSeedElements(
  sectionId: string,
  containerWidth: number,
  config: HeroSeedConfig,
): FreeElement[] {
  const eyebrowText = normalizeLabel(config.eyebrow, "Featured launch");
  const headingText = normalizeLabel(config.heading, "A focused hero with room for a strong offer.");
  const bodyText = normalizeLabel(
    config.body,
    "Start with a clean centered composition, then move each layer independently for desktop, tablet, and mobile.",
  );
  const primaryLabel = normalizeLabel(config.primaryLabel, "Start now");
  const secondaryLabel = normalizeLabel(config.secondaryLabel, "Learn more");
  const primaryHref = normalizeHref(config.primaryHref);
  const secondaryHref = normalizeHref(config.secondaryHref);

  const centerX = containerWidth / 2;
  const headingW = 760;
  const bodyW = 620;
  const eyebrowW = 220;
  const headingX = Math.round(centerX - headingW / 2);
  const bodyX = Math.round(centerX - bodyW / 2);
  const eyebrowX = Math.round(centerX - eyebrowW / 2);
  const primaryX = Math.round(centerX - 154);
  const secondaryX = Math.round(centerX + 10);

  const shapeOne = {
    ...createRectangleElement(104, 74, 240, 240),
    name: "Soft glow left",
    fill: "#60a5fa",
    borderColor: "transparent",
    borderRadius: 999,
    opacity: 0.18,
    sectionId,
    xPct: 104 / containerWidth,
    widthPct: 240 / containerWidth,
    responsive: {
      tablet: { xPct: 0.02, y: 72, widthPct: 0.24, height: 200, opacity: 0.18 },
      mobile: { xPct: -0.08, y: 34, widthPct: 0.5, height: 170, opacity: 0.16 },
    },
  } as RectangleElement;

  const shapeTwo = {
    ...createRectangleElement(containerWidth - 330, 338, 260, 260),
    name: "Soft glow right",
    fill: "#22c55e",
    borderColor: "transparent",
    borderRadius: 999,
    opacity: 0.14,
    sectionId,
    xPct: (containerWidth - 330) / containerWidth,
    widthPct: 260 / containerWidth,
    responsive: {
      tablet: { xPct: 0.74, y: 320, widthPct: 0.24, height: 200, opacity: 0.16 },
      mobile: { xPct: 0.58, y: 498, widthPct: 0.48, height: 160, opacity: 0.14 },
    },
  } as RectangleElement;

  const eyebrow = {
    ...createTextElement(eyebrowX, 104, eyebrowW, 28),
    name: "Eyebrow",
    content: eyebrowText,
    fontSize: 13,
    fontWeight: "semibold",
    color: "#bfdbfe",
    textAlign: "center",
    lineHeight: 1.25,
    sectionId,
    xPct: eyebrowX / containerWidth,
    widthPct: eyebrowW / containerWidth,
    responsive: {
      tablet: { xPct: 0.3, y: 82, widthPct: 0.4, fontSize: 13 },
      mobile: { xPct: 0.12, y: 64, widthPct: 0.76, fontSize: 12 },
    },
  } as TextElement;

  const heading = {
    ...createTextElement(headingX, 150, headingW, 160),
    name: "Heading",
    content: headingText,
    fontSize: 68,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "center",
    lineHeight: 1.03,
    sectionId,
    xPct: headingX / containerWidth,
    widthPct: headingW / containerWidth,
    responsive: {
      tablet: { xPct: 0.12, y: 126, widthPct: 0.76, height: 150, fontSize: 52 },
      mobile: { xPct: 0.06, y: 102, widthPct: 0.88, height: 150, fontSize: 36, lineHeight: 1.08 },
    },
  } as TextElement;

  const body = {
    ...createTextElement(bodyX, 326, bodyW, 84),
    name: "Body",
    content: bodyText,
    fontSize: 18,
    fontWeight: "normal",
    color: "#cbd5e1",
    textAlign: "center",
    lineHeight: 1.55,
    sectionId,
    xPct: bodyX / containerWidth,
    widthPct: bodyW / containerWidth,
    responsive: {
      tablet: { xPct: 0.16, y: 294, widthPct: 0.68, fontSize: 17 },
      mobile: { xPct: 0.07, y: 272, widthPct: 0.86, height: 118, fontSize: 16 },
    },
  } as TextElement;

  const primary = {
    ...createButtonElement(primaryX, 444, 148, 48),
    name: "Primary CTA",
    label: primaryLabel,
    href: primaryHref,
    fill: "#ffffff",
    textColor: "#0f172a",
    borderRadius: 999,
    fontSize: 15,
    fontWeight: "semibold",
    sectionId,
    xPct: primaryX / containerWidth,
    widthPct: 148 / containerWidth,
    responsive: {
      tablet: { xPct: 0.31, y: 422, widthPct: 0.18 },
      mobile: { xPct: 0.08, y: 414, widthPct: 0.4 },
    },
  } as ButtonElement;

  const secondary = {
    ...createButtonElement(secondaryX, 444, 148, 48),
    name: "Secondary CTA",
    label: secondaryLabel,
    href: secondaryHref,
    fill: "transparent",
    textColor: "#e2e8f0",
    borderColor: "#64748b",
    borderWidth: 1,
    borderRadius: 999,
    fontSize: 15,
    fontWeight: "semibold",
    sectionId,
    xPct: secondaryX / containerWidth,
    widthPct: 148 / containerWidth,
    responsive: {
      tablet: { xPct: 0.51, y: 422, widthPct: 0.18 },
      mobile: { xPct: 0.52, y: 414, widthPct: 0.4 },
    },
  } as ButtonElement;

  return [shapeOne, shapeTwo, eyebrow, heading, body, primary, secondary];
}

function createBackgroundHeroSeedElements(
  sectionId: string,
  containerWidth: number,
  config: HeroSeedConfig,
): FreeElement[] {
  const headingText = normalizeLabel(config.heading, "Put the message directly over the moment.");
  const bodyText = normalizeLabel(
    config.body,
    "Use this starter for photo-led, venue, product, portfolio, or campaign heroes with strong foreground text.",
  );
  const primaryLabel = normalizeLabel(config.primaryLabel, "Explore");
  const primaryHref = normalizeHref(config.primaryHref);
  const panelX = 92;

  const scrim = {
    ...createRectangleElement(56, 72, 620, 440),
    name: "Text scrim",
    fill: "#020617",
    borderColor: "#ffffff",
    borderWidth: 1,
    borderRadius: 28,
    opacity: 0.52,
    sectionId,
    xPct: 56 / containerWidth,
    widthPct: 620 / containerWidth,
    responsive: {
      tablet: { xPct: 0.06, y: 72, widthPct: 0.68, height: 390 },
      mobile: { xPct: 0.05, y: 56, widthPct: 0.9, height: 440, borderRadius: 24 },
    },
  } as RectangleElement;

  const eyebrow = {
    ...createTextElement(panelX, 116, 230, 28),
    name: "Eyebrow",
    content: normalizeLabel(config.eyebrow, "Field note"),
    fontSize: 13,
    fontWeight: "semibold",
    color: "#fde68a",
    textAlign: "left",
    lineHeight: 1.25,
    sectionId,
    xPct: panelX / containerWidth,
    widthPct: 230 / containerWidth,
    responsive: {
      tablet: { xPct: 0.1, y: 108, widthPct: 0.42 },
      mobile: { xPct: 0.1, y: 92, widthPct: 0.68, fontSize: 12 },
    },
  } as TextElement;

  const heading = {
    ...createTextElement(panelX, 168, 520, 160),
    name: "Heading",
    content: headingText,
    fontSize: 58,
    fontWeight: "bold",
    color: "#ffffff",
    textAlign: "left",
    lineHeight: 1.04,
    sectionId,
    xPct: panelX / containerWidth,
    widthPct: 520 / containerWidth,
    responsive: {
      tablet: { xPct: 0.1, y: 150, widthPct: 0.56, height: 148, fontSize: 46 },
      mobile: { xPct: 0.1, y: 132, widthPct: 0.8, height: 150, fontSize: 34 },
    },
  } as TextElement;

  const body = {
    ...createTextElement(panelX, 348, 470, 82),
    name: "Body",
    content: bodyText,
    fontSize: 17,
    fontWeight: "normal",
    color: "#e2e8f0",
    textAlign: "left",
    lineHeight: 1.55,
    sectionId,
    xPct: panelX / containerWidth,
    widthPct: 470 / containerWidth,
    responsive: {
      tablet: { xPct: 0.1, y: 314, widthPct: 0.55, fontSize: 16 },
      mobile: { xPct: 0.1, y: 300, widthPct: 0.78, height: 108, fontSize: 15 },
    },
  } as TextElement;

  const primary = {
    ...createButtonElement(panelX, 454, 136, 46),
    name: "Primary CTA",
    label: primaryLabel,
    href: primaryHref,
    fill: "#ffffff",
    textColor: "#111827",
    borderRadius: 999,
    fontSize: 15,
    fontWeight: "semibold",
    sectionId,
    xPct: panelX / containerWidth,
    widthPct: 136 / containerWidth,
    responsive: {
      tablet: { xPct: 0.1, y: 410, widthPct: 0.18 },
      mobile: { xPct: 0.1, y: 430, widthPct: 0.42 },
    },
  } as ButtonElement;

  return [scrim, eyebrow, heading, body, primary];
}

function createProductHeroSeedElements(
  sectionId: string,
  containerWidth: number,
  config: HeroSeedConfig,
): FreeElement[] {
  const split = createHeroSeedElements(sectionId, containerWidth, {
    ...config,
    preset: "split",
    eyebrow: normalizeLabel(config.eyebrow, "Product preview"),
    heading: normalizeLabel(config.heading, "Show the product and the promise together."),
    body: normalizeLabel(
      config.body,
      "Use images, cards, annotations, and CTAs as separate layers so the product story can be rearranged per viewport.",
    ),
  });

  const card = {
    ...createRectangleElement(containerWidth - 720, 396, 244, 92),
    name: "Metric card",
    fill: "#0f172a",
    borderColor: "#64748b",
    borderWidth: 1,
    borderRadius: 20,
    opacity: 0.88,
    sectionId,
    xPct: (containerWidth - 720) / containerWidth,
    widthPct: 244 / containerWidth,
    responsive: {
      tablet: { xPct: 0.56, y: 340, widthPct: 0.32, height: 82 },
      mobile: { xPct: 0.13, y: 622, widthPct: 0.74, height: 74 },
    },
  } as RectangleElement;

  const cardText = {
    ...createTextElement(containerWidth - 694, 418, 190, 46),
    name: "Metric label",
    content: "Live preview\nEvery layer editable",
    fontSize: 15,
    fontWeight: "semibold",
    color: "#e2e8f0",
    lineHeight: 1.35,
    sectionId,
    xPct: (containerWidth - 694) / containerWidth,
    widthPct: 190 / containerWidth,
    responsive: {
      tablet: { xPct: 0.59, y: 360, widthPct: 0.24, fontSize: 13 },
      mobile: { xPct: 0.18, y: 640, widthPct: 0.62, fontSize: 13 },
    },
  } as TextElement;

  return [...split, card, cardText];
}

function createEditorialHeroSeedElements(
  sectionId: string,
  containerWidth: number,
  config: HeroSeedConfig,
): FreeElement[] {
  const imageUrl = normalizeHref(
    config.imageUrl,
    "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=80",
  );
  const imageAlt = normalizeLabel(config.imageAlt, "Editorial hero image");

  const eyebrow = {
    ...createTextElement(80, 88, 220, 26),
    name: "Eyebrow",
    content: normalizeLabel(config.eyebrow, "Perspective"),
    fontSize: 13,
    fontWeight: "semibold",
    color: "#94a3b8",
    lineHeight: 1.25,
    sectionId,
    xPct: 80 / containerWidth,
    widthPct: 220 / containerWidth,
    responsive: {
      tablet: { xPct: 0.07, y: 76, widthPct: 0.36 },
      mobile: { xPct: 0.06, y: 52, widthPct: 0.68, fontSize: 12 },
    },
  } as TextElement;

  const heading = {
    ...createTextElement(80, 132, 660, 260),
    name: "Heading",
    content: normalizeLabel(config.heading, "A magazine-style hero with a cinematic image."),
    fontSize: 76,
    fontWeight: "bold",
    color: "#f8fafc",
    lineHeight: 0.98,
    sectionId,
    xPct: 80 / containerWidth,
    widthPct: 660 / containerWidth,
    responsive: {
      tablet: { xPct: 0.07, y: 116, widthPct: 0.62, height: 220, fontSize: 56 },
      mobile: { xPct: 0.06, y: 84, widthPct: 0.88, height: 180, fontSize: 40, lineHeight: 1.02 },
    },
  } as TextElement;

  const body = {
    ...createTextElement(84, 420, 440, 92),
    name: "Body",
    content: normalizeLabel(
      config.body,
      "A strong editorial structure for studios, portfolios, launches, and story-driven pages.",
    ),
    fontSize: 18,
    fontWeight: "normal",
    color: "#cbd5e1",
    lineHeight: 1.55,
    sectionId,
    xPct: 84 / containerWidth,
    widthPct: 440 / containerWidth,
    responsive: {
      tablet: { xPct: 0.07, y: 350, widthPct: 0.48, fontSize: 16 },
      mobile: { xPct: 0.06, y: 284, widthPct: 0.86, height: 98, fontSize: 15 },
    },
  } as TextElement;

  const image = {
    ...createImageElement(containerWidth - 570, 80, 490, 500),
    name: "Editorial Image",
    src: imageUrl,
    alt: imageAlt,
    objectFit: "cover",
    borderRadius: 34,
    sectionId,
    xPct: (containerWidth - 570) / containerWidth,
    widthPct: 490 / containerWidth,
    responsive: {
      tablet: { xPct: 0.58, y: 104, widthPct: 0.34, height: 390, borderRadius: 28 },
      mobile: { xPct: 0.06, y: 414, widthPct: 0.88, height: 250, borderRadius: 24 },
    },
  } as ImageElement;

  return [eyebrow, heading, body, image];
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
