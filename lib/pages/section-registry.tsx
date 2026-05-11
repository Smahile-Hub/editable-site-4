import type { ReactNode } from "react";

import type { FrameViewportPreset } from "@/lib/editor/types";
import type { PageSectionInstance, SectionTypeId } from "./types";
import { NavbarSection, NAVBAR_DEFAULTS } from "./navbar-section";
import type { NavbarProps } from "./navbar-section";
import { HeroSection, HERO_DEFAULTS } from "./hero-section";
import type { HeroProps } from "./hero-section";

type SectionPropsRecord = Record<string, unknown>;

export type SectionFieldType =
  | "text"
  | "textarea"
  | "url"
  | "imageUpload"
  | "select"
  | "color"
  | "number"
  | "divider";

export interface SectionFieldOption {
  label: string;
  value: string;
}

export interface SectionInspectorField {
  key: string;
  label: string;
  type: SectionFieldType;
  placeholder?: string;
  options?: SectionFieldOption[];
  min?: number;
  max?: number;
  step?: number;
}

export interface SectionRenderContext {
  viewport?: FrameViewportPreset;
  editor?: {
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
}

export interface SectionDefinition<TProps extends SectionPropsRecord = SectionPropsRecord> {
  id: SectionTypeId;
  label: string;
  category: string;
  defaultProps: TProps;
  inspectorFields: SectionInspectorField[];
  render: (props: TProps, context?: SectionRenderContext) => ReactNode;
  getLayerTitle: (props: TProps) => string;
}

type LogoStripProps = {
  sectionTitle?: string;
  bgColor?: string;
  minHeight?: number;
  eyebrow: string;
  heading: string;
  theme: "light" | "muted";
  logoOne: string;
  logoTwo: string;
  logoThree: string;
  logoFour: string;
  logoFive: string;
};

type FeatureGridProps = {
  sectionTitle?: string;
  bgColor?: string;
  minHeight?: number;
  eyebrow: string;
  heading: string;
  body: string;
  theme: "light" | "dark";
  cardOneTitle: string;
  cardOneBody: string;
  cardTwoTitle: string;
  cardTwoBody: string;
  cardThreeTitle: string;
  cardThreeBody: string;
};

type TestimonialProps = {
  sectionTitle?: string;
  bgColor?: string;
  minHeight?: number;
  eyebrow: string;
  quote: string;
  name: string;
  role: string;
  theme: "light" | "dark";
};

type CtaBandProps = {
  sectionTitle?: string;
  bgColor?: string;
  minHeight?: number;
  theme: "violet" | "dark";
  heading: string;
  body: string;
  buttonLabel: string;
  buttonHref: string;
};

type FooterProps = {
  sectionTitle?: string;
  bgColor?: string;
  minHeight?: number;
  theme: "dark" | "light";
  brand: string;
  body: string;
  linkOneLabel: string;
  linkOneHref: string;
  linkTwoLabel: string;
  linkTwoHref: string;
  linkThreeLabel: string;
  linkThreeHref: string;
};

type CustomSectionProps = {
  sectionTitle: string;
  bgColor: string;
  minHeight: number;
};

function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

// ─── Shared option lists ──────────────────────────────────────────────────────

const WEIGHT_OPTIONS: SectionFieldOption[] = [
  { label: "Normal",   value: "normal"   },
  { label: "Medium",   value: "medium"   },
  { label: "Semibold", value: "semibold" },
  { label: "Bold",     value: "bold"     },
];

const THEME_OPTIONS: SectionFieldOption[] = [
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

const YES_NO_OPTIONS: SectionFieldOption[] = [
  { label: "Yes", value: "yes" },
  { label: "No", value: "no" },
];

const ALIGN_OPTIONS: SectionFieldOption[] = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
];

const FLEX_JUSTIFY_OPTIONS: SectionFieldOption[] = [
  { label: "Start", value: "start" },
  { label: "Center", value: "center" },
  { label: "End", value: "end" },
];

const LOGO_STRIP_DEFAULTS: LogoStripProps = {
  sectionTitle: "Logo strip",
  bgColor: "#f8fafc",
  minHeight: 300,
  eyebrow: "Used by fast-moving teams",
  heading: "Built for sites that need polish without chaos.",
  theme: "muted",
  logoOne: "Northstar",
  logoTwo: "Meridian",
  logoThree: "Atlas",
  logoFour: "Verve",
  logoFive: "Summit",
};

const FEATURE_GRID_DEFAULTS: FeatureGridProps = {
  sectionTitle: "Feature grid",
  bgColor: "#ffffff",
  minHeight: 620,
  eyebrow: "Why teams switch",
  heading: "Structure and speed in the same workspace.",
  body:
    "Arrange polished sections on the canvas, keep the public runtime real, and stay ready for a deeper component system as the product grows.",
  theme: "light",
  cardOneTitle: "Instant clarity",
  cardOneBody: "Top-level sections make the page readable, editable, and easy to rearrange.",
  cardTwoTitle: "Preview everywhere",
  cardTwoBody: "Desktop, tablet, and mobile views stay one click away while editing the same page.",
  cardThreeTitle: "A calmer editor",
  cardThreeBody: "The canvas leads, with the inspector and layers panel supporting the work instead of dominating it.",
};

const TESTIMONIAL_DEFAULTS: TestimonialProps = {
  sectionTitle: "Testimonial",
  bgColor: "#f8fafc",
  minHeight: 420,
  eyebrow: "Client voice",
  quote:
    "This feels closer to arranging a product in space than wrestling with a traditional CMS.",
  name: "Avery Stone",
  role: "Creative Director, Meridian",
  theme: "light",
};

const CTA_BAND_DEFAULTS: CtaBandProps = {
  sectionTitle: "CTA band",
  bgColor: "#312e81",
  minHeight: 380,
  theme: "violet",
  heading: "Bring the next page to life in minutes.",
  body:
    "Insert a polished section, tune the message, and keep moving without losing the calm of the canvas.",
  buttonLabel: "Create a page",
  buttonHref: "/start",
};

const FOOTER_DEFAULTS: FooterProps = {
  sectionTitle: "Footer",
  bgColor: "#020617",
  minHeight: 260,
  theme: "dark",
  brand: "Northstar",
  body: "A page builder designed around real runtime output and a calmer editing flow.",
  linkOneLabel: "Privacy",
  linkOneHref: "/privacy",
  linkTwoLabel: "Terms",
  linkTwoHref: "/terms",
  linkThreeLabel: "Contact",
  linkThreeHref: "/contact",
};

const CUSTOM_SECTION_DEFAULTS: CustomSectionProps = {
  sectionTitle: "Custom section",
  bgColor: "#ffffff",
  minHeight: 480,
};

const EDITABLE_SECTION_FIELDS: SectionInspectorField[] = [
  { key: "sectionTitle", label: "Section name", type: "text" },
  { key: "bgColor", label: "Background", type: "color" },
  { key: "minHeight", label: "Height (px)", type: "number", min: 120, max: 1800 },
];

function renderString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function renderNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function renderEditableSectionShell(
  rawProps: Record<string, unknown>,
  defaults: { bgColor?: string; minHeight?: number },
  className = "",
) {
  const bgColor = renderString(rawProps.bgColor, defaults.bgColor ?? "#ffffff");
  const minHeight = renderNumber(rawProps.minHeight, defaults.minHeight ?? 420);

  return (
    <section
      className={className}
      style={{
        background: bgColor,
        minHeight,
      }}
    />
  );
}

export function mergeSectionProps<TProps extends SectionPropsRecord>(
  defaults: TProps,
  props: Record<string, unknown>,
) {
  return {
    ...defaults,
    ...props,
  } as TProps;
}

const sectionDefinitions = {
  navbar: {
    id: "navbar",
    label: "Navbar",
    category: "Navigation",
    defaultProps: NAVBAR_DEFAULTS,
    inspectorFields: [
      // ── Bar container ────────────────────────────────────────────
      { key: "_bar",          label: "BAR",               type: "divider" },
      { key: "bgColor",       label: "Background",        type: "color"   },
      { key: "height",        label: "Height (px)",       type: "number", min: 40, max: 200 },
      { key: "paddingX",      label: "Side padding (px)", type: "number", min: 0,  max: 120 },
      { key: "borderBottom",  label: "Bottom border",     type: "select", options: YES_NO_OPTIONS },
      { key: "borderColor",   label: "Border color",      type: "color"   },
      { key: "sticky",        label: "Sticky on scroll",  type: "select", options: [{ label: "No", value: "no" }, { label: "Yes", value: "yes" }] },
      // ── Desktop layout note ──────────────────────────────────────
      { key: "_desktop",      label: "DESKTOP LAYOUT — place canvas elements above", type: "divider" },
      // ── Mobile hamburger ─────────────────────────────────────────
      { key: "_mobile",       label: "MOBILE HAMBURGER",  type: "divider" },
      { key: "hamburgerAnchor", label: "Anchor",          type: "select", options: [
        { label: "Right", value: "right" },
        { label: "Left", value: "left" },
      ] },
      { key: "hamburgerOffsetX", label: "Offset X (px)",  type: "number", min: -120, max: 120 },
      { key: "hamburgerOffsetY", label: "Offset Y (px)",  type: "number", min: -40, max: 80 },
      { key: "hamburgerButtonSize", label: "Button size", type: "number", min: 24, max: 120 },
      { key: "hamburgerButtonBg", label: "Button bg",     type: "color"   },
      { key: "hamburgerOpenButtonBg", label: "Open button bg", type: "color" },
      { key: "hamburgerButtonBorderColor", label: "Button border", type: "color" },
      { key: "hamburgerOpenButtonBorderColor", label: "Open button border", type: "color" },
      { key: "hamburgerButtonBorderWidth", label: "Border width", type: "number", min: 0, max: 12 },
      { key: "hamburgerButtonRadius", label: "Button radius", type: "number", min: 0, max: 999 },
      { key: "mobileMenuBg",  label: "Dropdown bg",       type: "color"   },
      { key: "hamburgerClosedIcon", label: "Closed icon", type: "select", options: [
        { label: "Bars", value: "bars" },
        { label: "Dots", value: "dots" },
        { label: "Grid", value: "grid" },
        { label: "Plus", value: "plus" },
        { label: "Minus", value: "minus" },
        { label: "X", value: "x" },
      ] },
      { key: "hamburgerOpenIcon", label: "Open icon", type: "select", options: [
        { label: "X", value: "x" },
        { label: "Minus", value: "minus" },
        { label: "Plus", value: "plus" },
        { label: "Bars", value: "bars" },
        { label: "Dots", value: "dots" },
        { label: "Grid", value: "grid" },
      ] },
      { key: "hamburgerColor",label: "Hamburger color",   type: "color"   },
      { key: "hamburgerOpenColor", label: "Open icon color", type: "color" },
      { key: "hamburgerBarWidth", label: "Bar width",     type: "number", min: 8, max: 80 },
      { key: "hamburgerBarHeight", label: "Bar height",   type: "number", min: 1, max: 12 },
      { key: "hamburgerGap",  label: "Bar gap",           type: "number", min: 0, max: 24 },
      { key: "hamburgerBorderRadius", label: "Bar radius", type: "number", min: 0, max: 999 },
      { key: "_mobilebox",    label: "MOBILE DROPDOWN BOX", type: "divider" },
      { key: "mobileMenuAnchor", label: "Menu anchor",    type: "select", options: [
        { label: "Stretch", value: "stretch" },
        { label: "Left", value: "left" },
        { label: "Center", value: "center" },
        { label: "Right", value: "right" },
      ] },
      { key: "mobileMenuWidth", label: "Menu width (px)", type: "number", min: 0, max: 480 },
      { key: "mobileMenuOffsetX", label: "Offset X (px)", type: "number", min: -160, max: 160 },
      { key: "mobileMenuOffsetY", label: "Offset Y (px)", type: "number", min: -40, max: 160 },
      { key: "mobileMenuPaddingX", label: "Padding X",    type: "number", min: 0, max: 80 },
      { key: "mobileMenuPaddingY", label: "Padding Y",    type: "number", min: 0, max: 80 },
      { key: "mobileMenuGap", label: "Item gap",          type: "number", min: 0, max: 40 },
      { key: "mobileMenuBorderColor", label: "Menu border", type: "color" },
      { key: "mobileMenuBorderWidth", label: "Border width", type: "number", min: 0, max: 12 },
      { key: "mobileMenuBorderRadius", label: "Menu radius", type: "number", min: 0, max: 999 },
      { key: "_mobilecontent", label: "MOBILE DROPDOWN CONTENT", type: "divider" },
      { key: "mobileMenuDirection", label: "Content order", type: "select", options: [
        { label: "Normal", value: "column" },
        { label: "Reverse", value: "column-reverse" },
      ] },
      { key: "mobileMenuTextAlign", label: "Text align", type: "select", options: ALIGN_OPTIONS },
      { key: "mobileMenuLinkJustify", label: "Link align", type: "select", options: FLEX_JUSTIFY_OPTIONS },
      { key: "mobileMenuTextColor", label: "Text color", type: "color" },
      { key: "mobileMenuAnimation", label: "Open animation", type: "select", options: [
        { label: "Slide", value: "slide" },
        { label: "Fade", value: "fade" },
        { label: "Scale", value: "scale" },
        { label: "None", value: "none" },
      ] },
      { key: "mobileMenuLinkFontSize", label: "Font size", type: "number", min: 10, max: 32 },
      { key: "mobileMenuLinkFontWeight", label: "Font weight", type: "select", options: WEIGHT_OPTIONS },
      { key: "mobileMenuLinkPaddingY", label: "Link padding Y", type: "number", min: 0, max: 40 },
      { key: "mobileMenuDivider", label: "Link dividers", type: "select", options: YES_NO_OPTIONS },
      // ── Mobile dropdown links ────────────────────────────────────
      { key: "_mlinks",       label: "MOBILE MENU LINKS", type: "divider" },
      { key: "linkOneLabel",  label: "Link 1 label",      type: "text"    },
      { key: "linkOneHref",   label: "Link 1 href",       type: "url"     },
      { key: "linkTwoLabel",  label: "Link 2 label",      type: "text"    },
      { key: "linkTwoHref",   label: "Link 2 href",       type: "url"     },
      { key: "linkThreeLabel",label: "Link 3 label",      type: "text"    },
      { key: "linkThreeHref", label: "Link 3 href",       type: "url"     },
      { key: "linkFourLabel", label: "Link 4 label",      type: "text"    },
      { key: "linkFourHref",  label: "Link 4 href",       type: "url"     },
      { key: "linkFiveLabel", label: "Link 5 label",      type: "text"    },
      { key: "linkFiveHref",  label: "Link 5 href",       type: "url"     },
      { key: "linkSixLabel",  label: "Link 6 label",      type: "text"    },
      { key: "linkSixHref",   label: "Link 6 href",       type: "url"     },
      { key: "linkSevenLabel",label: "Link 7 label",      type: "text"    },
      { key: "linkSevenHref", label: "Link 7 href",       type: "url"     },
      { key: "linkEightLabel",label: "Link 8 label",      type: "text"    },
      { key: "linkEightHref", label: "Link 8 href",       type: "url"     },
      { key: "linkNineLabel", label: "Link 9 label",      type: "text"    },
      { key: "linkNineHref",  label: "Link 9 href",       type: "url"     },
      { key: "linkTenLabel",  label: "Link 10 label",     type: "text"    },
      { key: "linkTenHref",   label: "Link 10 href",      type: "url"     },
      // ── Mobile CTA ───────────────────────────────────────────────
      { key: "_mcta",         label: "MOBILE CTA",        type: "divider" },
      { key: "ctaShow",       label: "Show CTA",          type: "select", options: YES_NO_OPTIONS },
      { key: "mobileMenuCtaPlacement", label: "CTA position", type: "select", options: [
        { label: "Bottom", value: "bottom" },
        { label: "Top", value: "top" },
      ] },
      { key: "ctaLabel",      label: "Label",             type: "text"    },
      { key: "ctaHref",       label: "Href",              type: "url"     },
      { key: "ctaBg",         label: "Background",        type: "color"   },
      { key: "ctaColor",      label: "Text color",        type: "color"   },
      { key: "ctaBorderRadius",label: "Border radius",   type: "number", min: 0, max: 99 },
      { key: "ctaPaddingX",   label: "Padding X (px)",    type: "number", min: 0, max: 60 },
      { key: "ctaPaddingY",   label: "Padding Y (px)",    type: "number", min: 0, max: 40 },
      { key: "ctaFontSize",   label: "Font size (px)",    type: "number", min: 10, max: 28 },
      { key: "ctaFontWeight", label: "Font weight",       type: "select", options: WEIGHT_OPTIONS },
    ],
    render: (rawProps: NavbarProps, context?: SectionRenderContext) => (
      <NavbarSection
        {...rawProps}
        editor={context?.editor}
        viewport={context?.viewport}
      />
    ),
    getLayerTitle: () => "Navbar",
  } satisfies SectionDefinition<NavbarProps>,
  hero: {
    id: "hero",
    label: "Hero",
    category: "Hero",
    defaultProps: HERO_DEFAULTS,
    inspectorFields: [
      // ── Background ──────────────────────────────────────────────────────
      { key: "_bg",           label: "BACKGROUND",          type: "divider" },
      { key: "bgType",        label: "Type",                type: "select", options: [
        { label: "Solid",    value: "solid"    },
        { label: "Gradient", value: "gradient" },
        { label: "Image",    value: "image"    },
      ] },
      { key: "bgColor",       label: "Solid color",         type: "color"  },
      { key: "bgGradient",    label: "Gradient CSS",        type: "text"   },
      { key: "bgImageUrl",    label: "Image URL",           type: "url"    },
      { key: "bgImageFit",    label: "Image fit",           type: "select", options: [
        { label: "Cover",   value: "cover"   },
        { label: "Contain", value: "contain" },
      ] },
      { key: "bgImagePosition", label: "Image position",    type: "text"   },
      { key: "overlayColor", label: "Overlay color",        type: "color"  },
      { key: "overlayOpacity", label: "Overlay opacity",    type: "number", min: 0, max: 1, step: 0.05 },
      { key: "minHeight",     label: "Min height (px)",     type: "number", min: 0, max: 1200 },
      { key: "paddingY",      label: "Padding Y (px)",      type: "number", min: 0, max: 240 },
      { key: "paddingX",      label: "Padding X (px)",      type: "number", min: 0, max: 120 },
      // ── Layout ──────────────────────────────────────────────────────────
      { key: "_layout",       label: "LAYOUT",              type: "divider" },
      { key: "layout",        label: "Layout",              type: "select", options: [
        { label: "Split (text + image)", value: "split"     },
        { label: "Centered",             value: "centered"  },
        { label: "Left aligned",         value: "left"      },
        { label: "Image top",            value: "image-top" },
      ] },
      { key: "textAlign",     label: "Text align",          type: "select", options: ALIGN_OPTIONS },
      { key: "maxWidth",      label: "Max width (px)",      type: "number", min: 480, max: 1920 },
      { key: "gap",           label: "Column gap (px)",     type: "number", min: 0, max: 160 },
      // ── Eyebrow ─────────────────────────────────────────────────────────
      { key: "_eyebrow",      label: "EYEBROW",             type: "divider" },
      { key: "eyebrowShow",   label: "Show",                type: "select", options: YES_NO_OPTIONS },
      { key: "eyebrow",       label: "Text",                type: "text"   },
      { key: "eyebrowColor",  label: "Color",               type: "color"  },
      { key: "eyebrowBg",     label: "Background",          type: "color"  },
      { key: "eyebrowBorderColor",  label: "Border color",  type: "color"  },
      { key: "eyebrowBorderWidth",  label: "Border width",  type: "number", min: 0, max: 8 },
      { key: "eyebrowFontSize",     label: "Font size",     type: "number", min: 8, max: 20 },
      { key: "eyebrowFontWeight",   label: "Font weight",   type: "select", options: WEIGHT_OPTIONS },
      { key: "eyebrowBorderRadius", label: "Radius",        type: "number", min: 0, max: 999 },
      { key: "eyebrowPaddingX",     label: "Padding X",     type: "number", min: 0, max: 40 },
      { key: "eyebrowPaddingY",     label: "Padding Y",     type: "number", min: 0, max: 24 },
      { key: "eyebrowLetterSpacing",label: "Letter spacing",type: "text"   },
      // ── Heading ─────────────────────────────────────────────────────────
      { key: "_heading",      label: "HEADING",             type: "divider" },
      { key: "heading",       label: "Text",                type: "textarea" },
      { key: "headingColor",  label: "Color",               type: "color"  },
      { key: "headingFontSize",    label: "Font size (px)", type: "number", min: 16, max: 120 },
      { key: "headingFontWeight",  label: "Font weight",   type: "select", options: WEIGHT_OPTIONS },
      { key: "headingLineHeight",  label: "Line height",   type: "number", min: 0.8, max: 2.5, step: 0.05 },
      { key: "headingLetterSpacing", label: "Letter spacing", type: "text" },
      { key: "headingTag",    label: "HTML tag",            type: "select", options: [
        { label: "H1", value: "h1" },
        { label: "H2", value: "h2" },
        { label: "H3", value: "h3" },
      ] },
      // ── Body ────────────────────────────────────────────────────────────
      { key: "_body",         label: "BODY",                type: "divider" },
      { key: "bodyShow",      label: "Show",                type: "select", options: YES_NO_OPTIONS },
      { key: "body",          label: "Text",                type: "textarea" },
      { key: "bodyColor",     label: "Color",               type: "color"  },
      { key: "bodyFontSize",  label: "Font size (px)",      type: "number", min: 12, max: 32 },
      { key: "bodyFontWeight",label: "Font weight",         type: "select", options: WEIGHT_OPTIONS },
      { key: "bodyLineHeight",label: "Line height",         type: "number", min: 1, max: 2.5, step: 0.05 },
      { key: "bodyMaxWidth",  label: "Max width (px)",      type: "number", min: 0, max: 960 },
      // ── Primary CTA ─────────────────────────────────────────────────────
      { key: "_primary",      label: "PRIMARY BUTTON",      type: "divider" },
      { key: "primaryShow",   label: "Show",                type: "select", options: YES_NO_OPTIONS },
      { key: "primaryLabel",  label: "Label",               type: "text"   },
      { key: "primaryHref",   label: "Href",                type: "url"    },
      { key: "primaryBg",     label: "Background",          type: "color"  },
      { key: "primaryColor",  label: "Text color",          type: "color"  },
      { key: "primaryBorderColor",  label: "Border color",  type: "color"  },
      { key: "primaryBorderWidth",  label: "Border width",  type: "number", min: 0, max: 8 },
      { key: "primaryBorderRadius", label: "Radius",        type: "number", min: 0, max: 999 },
      { key: "primaryPaddingX",     label: "Padding X",     type: "number", min: 0, max: 80 },
      { key: "primaryPaddingY",     label: "Padding Y",     type: "number", min: 0, max: 40 },
      { key: "primaryFontSize",     label: "Font size",     type: "number", min: 10, max: 28 },
      { key: "primaryFontWeight",   label: "Font weight",   type: "select", options: WEIGHT_OPTIONS },
      // ── Secondary CTA ───────────────────────────────────────────────────
      { key: "_secondary",    label: "SECONDARY BUTTON",    type: "divider" },
      { key: "secondaryShow",   label: "Show",              type: "select", options: YES_NO_OPTIONS },
      { key: "secondaryLabel",  label: "Label",             type: "text"   },
      { key: "secondaryHref",   label: "Href",              type: "url"    },
      { key: "secondaryBg",     label: "Background",        type: "color"  },
      { key: "secondaryColor",  label: "Text color",        type: "color"  },
      { key: "secondaryBorderColor",  label: "Border color",type: "color"  },
      { key: "secondaryBorderWidth",  label: "Border width",type: "number", min: 0, max: 8 },
      { key: "secondaryBorderRadius", label: "Radius",      type: "number", min: 0, max: 999 },
      { key: "secondaryPaddingX",     label: "Padding X",   type: "number", min: 0, max: 80 },
      { key: "secondaryPaddingY",     label: "Padding Y",   type: "number", min: 0, max: 40 },
      { key: "secondaryFontSize",     label: "Font size",   type: "number", min: 10, max: 28 },
      { key: "secondaryFontWeight",   label: "Font weight", type: "select", options: WEIGHT_OPTIONS },
      // ── Image ───────────────────────────────────────────────────────────
      { key: "_image",        label: "IMAGE",               type: "divider" },
      { key: "imageShow",     label: "Show",                type: "select", options: YES_NO_OPTIONS },
      { key: "imageUrl",      label: "URL",                 type: "url"    },
      { key: "imageAlt",      label: "Alt text",            type: "text"   },
      { key: "imageHeight",   label: "Height (px)",         type: "number", min: 80, max: 900 },
      { key: "imageBorderRadius", label: "Radius",          type: "number", min: 0, max: 60 },
      { key: "imageShadow",   label: "Shadow CSS",          type: "text"   },
      { key: "imageObjectFit",label: "Object fit",          type: "select", options: [
        { label: "Cover",   value: "cover"   },
        { label: "Contain", value: "contain" },
      ] },
    ],
    render: (rawProps: HeroProps, context?: SectionRenderContext) => (
      <HeroSection
        {...rawProps}
        editor={context?.editor}
        viewport={context?.viewport}
      />
    ),
    getLayerTitle: (rawProps: HeroProps) =>
      (typeof rawProps.heading === "string" && rawProps.heading.trim())
        ? rawProps.heading
        : HERO_DEFAULTS.heading ?? "Hero",
  } satisfies SectionDefinition<HeroProps>,
  logoStrip: {
    id: "logoStrip",
    label: "Logo Strip",
    category: "Social Proof",
    defaultProps: LOGO_STRIP_DEFAULTS,
    inspectorFields: [
      ...EDITABLE_SECTION_FIELDS,
      { key: "theme", label: "Theme", type: "select", options: [
        { label: "Light", value: "light" },
        { label: "Muted", value: "muted" },
      ] },
      { key: "eyebrow", label: "Eyebrow", type: "text" },
      { key: "heading", label: "Heading", type: "text" },
      { key: "logoOne", label: "Logo 1", type: "text" },
      { key: "logoTwo", label: "Logo 2", type: "text" },
      { key: "logoThree", label: "Logo 3", type: "text" },
      { key: "logoFour", label: "Logo 4", type: "text" },
      { key: "logoFive", label: "Logo 5", type: "text" },
    ],
    render: (rawProps: LogoStripProps) => {
      const props = mergeSectionProps(LOGO_STRIP_DEFAULTS, rawProps);
      const muted = props.theme === "muted";

      return renderEditableSectionShell(
        props,
        {
          ...LOGO_STRIP_DEFAULTS,
          bgColor: muted ? "#f8fafc" : "#ffffff",
        },
        cx("border-y", muted ? "border-slate-200" : "border-slate-100"),
      );
    },
    getLayerTitle: (rawProps: LogoStripProps) =>
      renderString(rawProps.sectionTitle, "Logo strip"),
  } satisfies SectionDefinition<LogoStripProps>,
  featureGrid: {
    id: "featureGrid",
    label: "Feature Grid",
    category: "Content",
    defaultProps: FEATURE_GRID_DEFAULTS,
    inspectorFields: [
      ...EDITABLE_SECTION_FIELDS,
      { key: "theme", label: "Theme", type: "select", options: THEME_OPTIONS },
      { key: "eyebrow", label: "Eyebrow", type: "text" },
      { key: "heading", label: "Heading", type: "textarea" },
      { key: "body", label: "Body", type: "textarea" },
      { key: "cardOneTitle", label: "Card 1 Title", type: "text" },
      { key: "cardOneBody", label: "Card 1 Body", type: "textarea" },
      { key: "cardTwoTitle", label: "Card 2 Title", type: "text" },
      { key: "cardTwoBody", label: "Card 2 Body", type: "textarea" },
      { key: "cardThreeTitle", label: "Card 3 Title", type: "text" },
      { key: "cardThreeBody", label: "Card 3 Body", type: "textarea" },
    ],
    render: (rawProps: FeatureGridProps) => {
      const props = mergeSectionProps(FEATURE_GRID_DEFAULTS, rawProps);
      const dark = props.theme === "dark";

      return renderEditableSectionShell(
        props,
        {
          ...FEATURE_GRID_DEFAULTS,
          bgColor: dark ? "#020617" : "#ffffff",
        },
        dark ? "text-white" : "text-slate-950",
      );
    },
    getLayerTitle: (rawProps: FeatureGridProps) =>
      renderString(rawProps.sectionTitle, renderString(rawProps.heading, FEATURE_GRID_DEFAULTS.heading)),
  } satisfies SectionDefinition<FeatureGridProps>,
  testimonial: {
    id: "testimonial",
    label: "Testimonial",
    category: "Social Proof",
    defaultProps: TESTIMONIAL_DEFAULTS,
    inspectorFields: [
      ...EDITABLE_SECTION_FIELDS,
      { key: "theme", label: "Theme", type: "select", options: THEME_OPTIONS },
      { key: "eyebrow", label: "Eyebrow", type: "text" },
      { key: "quote", label: "Quote", type: "textarea" },
      { key: "name", label: "Name", type: "text" },
      { key: "role", label: "Role", type: "text" },
    ],
    render: (rawProps: TestimonialProps) => {
      const props = mergeSectionProps(TESTIMONIAL_DEFAULTS, rawProps);
      const dark = props.theme === "dark";

      return renderEditableSectionShell(
        props,
        {
          ...TESTIMONIAL_DEFAULTS,
          bgColor: dark ? "#0f172a" : "#f8fafc",
        },
        dark ? "text-white" : "text-slate-950",
      );
    },
    getLayerTitle: (rawProps: TestimonialProps) =>
      renderString(rawProps.sectionTitle, renderString(rawProps.name, TESTIMONIAL_DEFAULTS.name)),
  } satisfies SectionDefinition<TestimonialProps>,
  ctaBand: {
    id: "ctaBand",
    label: "CTA Band",
    category: "Conversion",
    defaultProps: CTA_BAND_DEFAULTS,
    inspectorFields: [
      ...EDITABLE_SECTION_FIELDS,
      { key: "theme", label: "Theme", type: "select", options: [
        { label: "Violet", value: "violet" },
        { label: "Dark", value: "dark" },
      ] },
      { key: "heading", label: "Heading", type: "textarea" },
      { key: "body", label: "Body", type: "textarea" },
      { key: "buttonLabel", label: "Button Label", type: "text" },
      { key: "buttonHref", label: "Button Href", type: "url" },
    ],
    render: (rawProps: CtaBandProps) => {
      const props = mergeSectionProps(CTA_BAND_DEFAULTS, rawProps);
      const violet = props.theme === "violet";

      return renderEditableSectionShell(
        props,
        {
          ...CTA_BAND_DEFAULTS,
          bgColor: violet ? "linear-gradient(135deg,#7c3aed,#2563eb)" : "#020617",
        },
        "text-white",
      );
    },
    getLayerTitle: (rawProps: CtaBandProps) =>
      renderString(rawProps.sectionTitle, renderString(rawProps.heading, CTA_BAND_DEFAULTS.heading)),
  } satisfies SectionDefinition<CtaBandProps>,
  footer: {
    id: "footer",
    label: "Footer",
    category: "Footer",
    defaultProps: FOOTER_DEFAULTS,
    inspectorFields: [
      ...EDITABLE_SECTION_FIELDS,
      { key: "theme", label: "Theme", type: "select", options: THEME_OPTIONS },
      { key: "brand", label: "Brand", type: "text" },
      { key: "body", label: "Body", type: "textarea" },
      { key: "linkOneLabel", label: "Link 1 Label", type: "text" },
      { key: "linkOneHref", label: "Link 1 Href", type: "url" },
      { key: "linkTwoLabel", label: "Link 2 Label", type: "text" },
      { key: "linkTwoHref", label: "Link 2 Href", type: "url" },
      { key: "linkThreeLabel", label: "Link 3 Label", type: "text" },
      { key: "linkThreeHref", label: "Link 3 Href", type: "url" },
    ],
    render: (rawProps: FooterProps) => {
      const props = mergeSectionProps(FOOTER_DEFAULTS, rawProps);
      const dark = props.theme === "dark";

      return renderEditableSectionShell(
        props,
        {
          ...FOOTER_DEFAULTS,
          bgColor: dark ? "#020617" : "#f1f5f9",
        },
        dark ? "text-white" : "text-slate-950",
      );
    },
    getLayerTitle: (rawProps: FooterProps) =>
      renderString(rawProps.sectionTitle, renderString(rawProps.brand, FOOTER_DEFAULTS.brand)),
  } satisfies SectionDefinition<FooterProps>,
  custom: {
    id: "custom",
    label: "Custom Section",
    category: "Custom",
    defaultProps: CUSTOM_SECTION_DEFAULTS,
    inspectorFields: EDITABLE_SECTION_FIELDS,
    render: (rawProps: CustomSectionProps) => {
      const props = mergeSectionProps(CUSTOM_SECTION_DEFAULTS, rawProps);
      return renderEditableSectionShell(props, CUSTOM_SECTION_DEFAULTS);
    },
    getLayerTitle: (rawProps: CustomSectionProps) =>
      renderString(rawProps.sectionTitle, CUSTOM_SECTION_DEFAULTS.sectionTitle),
  } satisfies SectionDefinition<CustomSectionProps>,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const SECTION_DEFINITIONS = sectionDefinitions as unknown as Record<SectionTypeId, SectionDefinition<any>>;

export const SECTION_LIBRARY = Object.values(SECTION_DEFINITIONS);

export function isSectionTypeId(value: unknown): value is SectionTypeId {
  return typeof value === "string" && value in SECTION_DEFINITIONS;
}

export function getSectionDefinition(type: SectionTypeId) {
  return SECTION_DEFINITIONS[type];
}

export function getSectionDisplayName(section: PageSectionInstance) {
  const definition = getSectionDefinition(section.type);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const props = mergeSectionProps(definition.defaultProps as any, section.props);

  return definition.getLayerTitle(props);
}
