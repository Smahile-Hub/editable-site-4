import crypto from "node:crypto";

import {
  createEmptyPageSource,
  createHeroSeedElements,
  createNavbarSeedElements,
  createSectionInstance,
} from "./source";
import type { CanvasPageSource, PageDocument, StructuredPageSource } from "./types";

function createPageDocument(input: {
  title: string;
  slug: string;
  status: "draft" | "published";
  source: StructuredPageSource | CanvasPageSource;
  timestamp: string;
}) {
  return {
    id: crypto.randomUUID(),
    title: input.title,
    slug: input.slug,
    status: input.status,
    source: input.source,
    createdAt: input.timestamp,
    updatedAt: input.timestamp,
  } satisfies PageDocument;
}

export function createSeedPages(): PageDocument[] {
  const timestamp = new Date().toISOString();
  const desktopWidth = 1440;
  const homeNavbar = createSectionInstance("navbar", {
    brand: "Northstar",
    linkOneLabel: "Editor",
    linkOneHref: "/about",
    linkTwoLabel: "Features",
    linkTwoHref: "/about",
    linkThreeLabel: "Studio",
    linkThreeHref: "/studio",
    ctaLabel: "Create page",
    ctaHref: "/studio",
  });
  const aboutNavbar = createSectionInstance("navbar", {
    brand: "Northstar",
    theme: "light",
  });
  const homeHero = createSectionInstance("hero", {
    eyebrow: "Component-driven editing",
    heading: "Build real pages with calm structure and live preview switching.",
    body:
      "Step two moves the editor from markup stacks into reusable React sections, with desktop, tablet, and mobile preview ready on every selected page.",
    primaryLabel: "View about page",
    primaryHref: "/about",
    secondaryLabel: "Open studio",
    secondaryHref: "/studio",
  });
  const aboutHero = createSectionInstance("hero", {
    theme: "dark",
    eyebrow: "About this foundation",
    heading: "The canvas now leads, and the runtime stays real.",
    body:
      "Pages are made of actual React-backed sections, not a loose export blob. That gives the editor a better long-term spine for components, responsive behavior, and plugins.",
    primaryLabel: "Back home",
    primaryHref: "/",
    secondaryLabel: "Open studio",
    secondaryHref: "/studio",
  });

  const homeSource: CanvasPageSource = {
    version: 3,
    sections: [
      homeNavbar,
      homeHero,
      createSectionInstance("logoStrip", {
        heading: "Designed for sites that need structure without losing velocity.",
      }),
      createSectionInstance("featureGrid", {
        heading: "A page builder that feels spatial but stays real.",
        cardOneTitle: "Shared section library",
        cardOneBody:
          "Every page pulls from the same curated section catalog with structured props.",
        cardTwoTitle: "Live device preview",
        cardTwoBody:
          "Any selected page can switch between desktop, tablet, and mobile without changing the page data model.",
        cardThreeTitle: "Cleaner editing loop",
        cardThreeBody:
          "Layers, overlays, and the inspector all point at the same top-level section system.",
      }),
      createSectionInstance("testimonial", {
        quote:
          "This now feels like a real product editor instead of a theme preview trapped in admin chrome.",
        name: "Jordan Vale",
        role: "Product Lead, Summit",
      }),
      createSectionInstance("ctaBand", {
        heading: "Start the next page with a polished section in seconds.",
        body:
          "Add a hero, reorder features, switch to mobile preview, and keep the page real all the way through.",
        buttonLabel: "Open studio",
        buttonHref: "/studio",
      }),
      createSectionInstance("footer", {
        brand: "Northstar",
      }),
    ],
    elements: [
      ...createNavbarSeedElements(homeNavbar.id, desktopWidth, {
        brandHref: "/",
        brandLabel: "Northstar",
        ctaHref: "/studio",
        ctaLabel: "Create page",
        links: [
          { label: "Editor", href: "/about" },
          { label: "Features", href: "/about" },
          { label: "Studio", href: "/studio" },
        ],
      }),
      ...createHeroSeedElements(homeHero.id, desktopWidth, {
        eyebrow: "Component-driven editing",
        heading: "Build real pages with calm structure and live preview switching.",
        body:
          "Step two moves the editor from markup stacks into reusable React sections, with desktop, tablet, and mobile preview ready on every selected page.",
        primaryLabel: "View about page",
        primaryHref: "/about",
        secondaryLabel: "Open studio",
        secondaryHref: "/studio",
      }),
    ],
  };

  const aboutSource: CanvasPageSource = {
    version: 3,
    sections: [
      aboutNavbar,
      aboutHero,
      createSectionInstance("featureGrid", {
        theme: "light",
        eyebrow: "What changed",
        heading: "A calmer editor with stronger internals.",
        body:
          "Step two adds a reusable section system, live overlays, and inspector-driven editing without collapsing back into a cramped dashboard.",
        cardOneTitle: "Top-level selection",
        cardOneBody:
          "Users click real sections in the frame and edit them from the inspector with clear layer feedback.",
        cardTwoTitle: "Shared structure",
        cardTwoBody:
          "Desktop, tablet, and mobile previews all point at the same section order and data in this milestone.",
        cardThreeTitle: "Future runway",
        cardThreeBody:
          "This gives the editor a clean next move into deeper nested components and richer responsive controls.",
      }),
      createSectionInstance("footer", {
        theme: "light",
        brand: "Northstar",
      }),
    ],
    elements: [
      ...createNavbarSeedElements(aboutNavbar.id, desktopWidth, {
        brandHref: "/",
        brandLabel: "Northstar",
      }),
      ...createHeroSeedElements(aboutHero.id, desktopWidth, {
        eyebrow: "About this foundation",
        heading: "The canvas now leads, and the runtime stays real.",
        body:
          "Pages are made of actual React-backed sections, not a loose export blob. That gives the editor a better long-term spine for components, responsive behavior, and plugins.",
        primaryLabel: "Back home",
        primaryHref: "/",
        secondaryLabel: "Open studio",
        secondaryHref: "/studio",
      }),
    ],
  };

  const studioSource = createEmptyPageSource();

  return [
    createPageDocument({
      title: "Home",
      slug: "home",
      status: "published",
      source: homeSource,
      timestamp,
    }),
    createPageDocument({
      title: "About",
      slug: "about",
      status: "published",
      source: aboutSource,
      timestamp,
    }),
    createPageDocument({
      title: "Studio",
      slug: "studio",
      status: "draft",
      source: studioSource,
      timestamp,
    }),
  ];
}
