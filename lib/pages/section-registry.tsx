import type { ReactNode } from "react";

import type { FrameViewportPreset } from "@/lib/editor/types";
import type { PageSectionInstance, SectionTypeId } from "./types";
import { NavbarSection, NAVBAR_DEFAULTS } from "./navbar-section";
import type { NavbarProps } from "./navbar-section";

type SectionPropsRecord = Record<string, unknown>;

export type SectionFieldType =
  | "text"
  | "textarea"
  | "url"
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

type HeroProps = {
  theme: "light" | "dark";
  eyebrow: string;
  heading: string;
  body: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  imageUrl: string;
  imageAlt: string;
};

type LogoStripProps = {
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
  eyebrow: string;
  quote: string;
  name: string;
  role: string;
  theme: "light" | "dark";
};

type CtaBandProps = {
  theme: "violet" | "dark";
  heading: string;
  body: string;
  buttonLabel: string;
  buttonHref: string;
};

type FooterProps = {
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

const HERO_DEFAULTS: HeroProps = {
  theme: "light",
  eyebrow: "Spatial site editor",
  heading: "Lay out real pages on a calm, open canvas.",
  body:
    "Use responsive sections, live preview switching, and a clean component system to build pages visually without dropping into raw markup.",
  primaryLabel: "Start a page",
  primaryHref: "/start",
  secondaryLabel: "View pricing",
  secondaryHref: "/pricing",
  imageUrl:
    "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=80",
  imageAlt: "Modern workspace with screens and warm lighting",
};

const LOGO_STRIP_DEFAULTS: LogoStripProps = {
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
  eyebrow: "Client voice",
  quote:
    "This feels closer to arranging a product in space than wrestling with a traditional CMS.",
  name: "Avery Stone",
  role: "Creative Director, Meridian",
  theme: "light",
};

const CTA_BAND_DEFAULTS: CtaBandProps = {
  theme: "violet",
  heading: "Bring the next page to life in minutes.",
  body:
    "Insert a polished section, tune the message, and keep moving without losing the calm of the canvas.",
  buttonLabel: "Create a page",
  buttonHref: "/start",
};

const FOOTER_DEFAULTS: FooterProps = {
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

function renderLink(href: unknown) {
  return typeof href === "string" && href.trim() ? href : "#";
}

function renderString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value : fallback;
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
      { key: "borderBottom",  label: "Bottom border",     type: "select", options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
      { key: "borderColor",   label: "Border color",      type: "color"   },
      { key: "sticky",        label: "Sticky on scroll",  type: "select", options: [{ label: "No", value: "no" }, { label: "Yes", value: "yes" }] },
      // ── Desktop layout note ──────────────────────────────────────
      { key: "_desktop",      label: "DESKTOP LAYOUT — place canvas elements above", type: "divider" },
      // ── Mobile hamburger ─────────────────────────────────────────
      { key: "_mobile",       label: "MOBILE HAMBURGER",  type: "divider" },
      { key: "mobileMenuBg",  label: "Dropdown bg",       type: "color"   },
      { key: "hamburgerColor",label: "Hamburger color",   type: "color"   },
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
      // ── Mobile CTA ───────────────────────────────────────────────
      { key: "_mcta",         label: "MOBILE CTA",        type: "divider" },
      { key: "ctaShow",       label: "Show CTA",          type: "select", options: [{ label: "Yes", value: "yes" }, { label: "No", value: "no" }] },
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
      <NavbarSection {...rawProps} viewport={context?.viewport} />
    ),
    getLayerTitle: () => "Navbar",
  } satisfies SectionDefinition<NavbarProps>,
  hero: {
    id: "hero",
    label: "Hero",
    category: "Hero",
    defaultProps: HERO_DEFAULTS,
    inspectorFields: [
      { key: "theme", label: "Theme", type: "select", options: THEME_OPTIONS },
      { key: "eyebrow", label: "Eyebrow", type: "text" },
      { key: "heading", label: "Heading", type: "textarea" },
      { key: "body", label: "Body", type: "textarea" },
      { key: "primaryLabel", label: "Primary Label", type: "text" },
      { key: "primaryHref", label: "Primary Href", type: "url" },
      { key: "secondaryLabel", label: "Secondary Label", type: "text" },
      { key: "secondaryHref", label: "Secondary Href", type: "url" },
      { key: "imageUrl", label: "Image Url", type: "url" },
      { key: "imageAlt", label: "Image Alt", type: "text" },
    ],
    render: (rawProps: HeroProps) => {
      const props = mergeSectionProps(HERO_DEFAULTS, rawProps);
      const dark = props.theme === "dark";

      return (
        <section
          className={cx(
            "relative overflow-hidden",
            dark
              ? "bg-[radial-gradient(circle_at_top_left,rgba(96,165,250,0.25),transparent_28%),linear-gradient(135deg,#020617,#111827_45%,#1d4ed8)] text-white"
              : "bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.18),transparent_28%),linear-gradient(135deg,#fff7ed,#ffffff_45%,#eff6ff)] text-slate-950",
          )}
        >
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 py-16 md:grid-cols-[1.15fr_0.85fr] md:items-center md:py-24">
            <div>
              <div
                className={cx(
                  "inline-flex items-center rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em]",
                  dark
                    ? "bg-white/10 text-slate-100"
                    : "bg-amber-500/12 text-amber-700",
                )}
              >
                {renderString(props.eyebrow, HERO_DEFAULTS.eyebrow)}
              </div>
              <h1 className="mt-6 max-w-[12ch] text-4xl font-semibold tracking-tight sm:text-5xl md:text-6xl">
                {renderString(props.heading, HERO_DEFAULTS.heading)}
              </h1>
              <p
                className={cx(
                  "mt-5 max-w-2xl text-base leading-8 md:text-lg",
                  dark ? "text-slate-300" : "text-slate-600",
                )}
              >
                {renderString(props.body, HERO_DEFAULTS.body)}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  className={cx(
                    "inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition",
                    dark
                      ? "bg-white text-slate-950 hover:bg-slate-100"
                      : "bg-slate-950 text-white hover:bg-slate-800",
                  )}
                  href={renderLink(props.primaryHref)}
                >
                  {renderString(props.primaryLabel, HERO_DEFAULTS.primaryLabel)}
                </a>
                <a
                  className={cx(
                    "inline-flex items-center justify-center rounded-full border px-5 py-3 text-sm font-semibold transition",
                    dark
                      ? "border-white/15 text-white hover:bg-white/6"
                      : "border-slate-300 text-slate-900 hover:bg-white/60",
                  )}
                  href={renderLink(props.secondaryHref)}
                >
                  {renderString(
                    props.secondaryLabel,
                    HERO_DEFAULTS.secondaryLabel,
                  )}
                </a>
              </div>
            </div>

            <div className="relative">
              <div className="absolute inset-0 rounded-[28px] bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.28),transparent_45%)] blur-2xl" />
              <img
                alt={renderString(props.imageAlt, HERO_DEFAULTS.imageAlt)}
                className="relative block h-[360px] w-full rounded-[28px] object-cover shadow-[0_35px_90px_rgba(15,23,42,0.25)] md:h-[460px]"
                src={renderString(props.imageUrl, HERO_DEFAULTS.imageUrl)}
              />
            </div>
          </div>
        </section>
      );
    },
    getLayerTitle: (rawProps: HeroProps) =>
      renderString(rawProps.heading, HERO_DEFAULTS.heading),
  } satisfies SectionDefinition<HeroProps>,
  logoStrip: {
    id: "logoStrip",
    label: "Logo Strip",
    category: "Social Proof",
    defaultProps: LOGO_STRIP_DEFAULTS,
    inspectorFields: [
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

      return (
        <section className={cx("border-y", muted ? "border-slate-200 bg-slate-50" : "border-slate-100 bg-white")}>
          <div className="mx-auto max-w-6xl px-6 py-10">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              {renderString(props.eyebrow, LOGO_STRIP_DEFAULTS.eyebrow)}
            </p>
            <p className="mt-3 text-lg font-medium tracking-tight text-slate-900">
              {renderString(props.heading, LOGO_STRIP_DEFAULTS.heading)}
            </p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                props.logoOne,
                props.logoTwo,
                props.logoThree,
                props.logoFour,
                props.logoFive,
              ].map((logo, index) => (
                <div
                  key={`${logo}-${index}`}
                  className="flex h-16 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold uppercase tracking-[0.18em] text-slate-500"
                >
                  {renderString(logo, `Logo ${index + 1}`)}
                </div>
              ))}
            </div>
          </div>
        </section>
      );
    },
    getLayerTitle: () => "Logo strip",
  } satisfies SectionDefinition<LogoStripProps>,
  featureGrid: {
    id: "featureGrid",
    label: "Feature Grid",
    category: "Content",
    defaultProps: FEATURE_GRID_DEFAULTS,
    inspectorFields: [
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

      return (
        <section className={cx(dark ? "bg-slate-950 text-white" : "bg-white text-slate-950")}>
          <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
            <div className="max-w-3xl">
              <p className={cx("text-xs font-semibold uppercase tracking-[0.22em]", dark ? "text-slate-400" : "text-violet-600")}>
                {renderString(props.eyebrow, FEATURE_GRID_DEFAULTS.eyebrow)}
              </p>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight md:text-5xl">
                {renderString(props.heading, FEATURE_GRID_DEFAULTS.heading)}
              </h2>
              <p className={cx("mt-4 text-base leading-8 md:text-lg", dark ? "text-slate-300" : "text-slate-600")}>
                {renderString(props.body, FEATURE_GRID_DEFAULTS.body)}
              </p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {[
                [props.cardOneTitle, props.cardOneBody],
                [props.cardTwoTitle, props.cardTwoBody],
                [props.cardThreeTitle, props.cardThreeBody],
              ].map(([title, body], index) => (
                <article
                  key={`${title}-${index}`}
                  className={cx(
                    "rounded-[24px] border p-6 shadow-[0_24px_80px_rgba(15,23,42,0.08)]",
                    dark
                      ? "border-white/10 bg-white/5"
                      : "border-slate-200 bg-slate-50",
                  )}
                >
                  <h3 className="text-xl font-semibold tracking-tight">
                    {renderString(title, `Card ${index + 1}`)}
                  </h3>
                  <p className={cx("mt-3 text-sm leading-7", dark ? "text-slate-300" : "text-slate-600")}>
                    {renderString(body, FEATURE_GRID_DEFAULTS.cardOneBody)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      );
    },
    getLayerTitle: (rawProps: FeatureGridProps) =>
      renderString(rawProps.heading, FEATURE_GRID_DEFAULTS.heading),
  } satisfies SectionDefinition<FeatureGridProps>,
  testimonial: {
    id: "testimonial",
    label: "Testimonial",
    category: "Social Proof",
    defaultProps: TESTIMONIAL_DEFAULTS,
    inspectorFields: [
      { key: "theme", label: "Theme", type: "select", options: THEME_OPTIONS },
      { key: "eyebrow", label: "Eyebrow", type: "text" },
      { key: "quote", label: "Quote", type: "textarea" },
      { key: "name", label: "Name", type: "text" },
      { key: "role", label: "Role", type: "text" },
    ],
    render: (rawProps: TestimonialProps) => {
      const props = mergeSectionProps(TESTIMONIAL_DEFAULTS, rawProps);
      const dark = props.theme === "dark";

      return (
        <section className={cx(dark ? "bg-[#0f172a] text-white" : "bg-slate-50 text-slate-950")}>
          <div className="mx-auto max-w-4xl px-6 py-16">
            <div
              className={cx(
                "rounded-[28px] border p-8 shadow-[0_24px_90px_rgba(15,23,42,0.08)] md:p-10",
                dark ? "border-white/10 bg-white/5" : "border-slate-200 bg-white",
              )}
            >
              <p className={cx("text-xs font-semibold uppercase tracking-[0.22em]", dark ? "text-slate-400" : "text-violet-600")}>
                {renderString(props.eyebrow, TESTIMONIAL_DEFAULTS.eyebrow)}
              </p>
              <p className="mt-5 text-2xl font-medium leading-[1.55] tracking-tight md:text-3xl">
                &ldquo;{renderString(props.quote, TESTIMONIAL_DEFAULTS.quote)}&rdquo;
              </p>
              <div className="mt-8">
                <p className="text-base font-semibold">
                  {renderString(props.name, TESTIMONIAL_DEFAULTS.name)}
                </p>
                <p className={cx("mt-1 text-sm", dark ? "text-slate-300" : "text-slate-600")}>
                  {renderString(props.role, TESTIMONIAL_DEFAULTS.role)}
                </p>
              </div>
            </div>
          </div>
        </section>
      );
    },
    getLayerTitle: (rawProps: TestimonialProps) =>
      renderString(rawProps.name, TESTIMONIAL_DEFAULTS.name),
  } satisfies SectionDefinition<TestimonialProps>,
  ctaBand: {
    id: "ctaBand",
    label: "CTA Band",
    category: "Conversion",
    defaultProps: CTA_BAND_DEFAULTS,
    inspectorFields: [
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

      return (
        <section
          className={cx(
            violet
              ? "bg-[linear-gradient(135deg,#7c3aed,#2563eb)] text-white"
              : "bg-slate-950 text-white",
          )}
        >
          <div className="mx-auto max-w-5xl px-6 py-16 text-center md:py-20">
            <h2 className="text-3xl font-semibold tracking-tight md:text-5xl">
              {renderString(props.heading, CTA_BAND_DEFAULTS.heading)}
            </h2>
            <p className="mx-auto mt-4 max-w-3xl text-base leading-8 text-white/78 md:text-lg">
              {renderString(props.body, CTA_BAND_DEFAULTS.body)}
            </p>
            <div className="mt-8">
              <a
                className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
                href={renderLink(props.buttonHref)}
              >
                {renderString(props.buttonLabel, CTA_BAND_DEFAULTS.buttonLabel)}
              </a>
            </div>
          </div>
        </section>
      );
    },
    getLayerTitle: (rawProps: CtaBandProps) =>
      renderString(rawProps.heading, CTA_BAND_DEFAULTS.heading),
  } satisfies SectionDefinition<CtaBandProps>,
  footer: {
    id: "footer",
    label: "Footer",
    category: "Footer",
    defaultProps: FOOTER_DEFAULTS,
    inspectorFields: [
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

      return (
        <footer className={cx(dark ? "bg-[#020617] text-white" : "bg-slate-100 text-slate-950")}>
          <div className="mx-auto grid max-w-6xl gap-8 px-6 py-10 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <p className="text-lg font-semibold tracking-tight">
                {renderString(props.brand, FOOTER_DEFAULTS.brand)}
              </p>
              <p className={cx("mt-3 max-w-2xl text-sm leading-7", dark ? "text-slate-300" : "text-slate-600")}>
                {renderString(props.body, FOOTER_DEFAULTS.body)}
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              {[
                [props.linkOneLabel, props.linkOneHref],
                [props.linkTwoLabel, props.linkTwoHref],
                [props.linkThreeLabel, props.linkThreeHref],
              ].map(([label, href], index) => (
                <a
                  key={`${label}-${index}`}
                  className={cx(dark ? "text-slate-300 hover:text-white" : "text-slate-600 hover:text-slate-950")}
                  href={renderLink(href)}
                >
                  {renderString(label, `Link ${index + 1}`)}
                </a>
              ))}
            </div>
          </div>
        </footer>
      );
    },
    getLayerTitle: (rawProps: FooterProps) =>
      renderString(rawProps.brand, FOOTER_DEFAULTS.brand),
  } satisfies SectionDefinition<FooterProps>,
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
