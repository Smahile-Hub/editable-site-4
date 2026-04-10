import crypto from "node:crypto";

import type {
  MarkupSectionNode,
  SectionNode,
  StructuredPageSource,
} from "./types";

const BASE_RUNTIME_CSS = `
  * {
    box-sizing: border-box;
  }

  html {
    min-height: 100%;
    background: #ffffff;
  }

  body {
    margin: 0;
    min-height: 100%;
    background: #ffffff;
    color: #0f172a;
    font-family: "Helvetica Neue", Arial, sans-serif;
  }

  a {
    color: inherit;
  }

  img {
    display: block;
    max-width: 100%;
    height: auto;
  }

  .builder-shell {
    width: min(1120px, calc(100% - 32px));
    margin: 0 auto;
  }

  .builder-hero {
    padding: 112px 0 72px;
    background:
      radial-gradient(circle at top left, rgba(245, 158, 11, 0.18), transparent 28%),
      linear-gradient(135deg, #fff7ed 0%, #ffffff 45%, #eff6ff 100%);
  }

  .builder-kicker {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 999px;
    background: rgba(245, 158, 11, 0.12);
    color: #b45309;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .builder-hero h1 {
    margin: 24px 0 18px;
    max-width: 12ch;
    font-size: clamp(3.4rem, 8vw, 5.8rem);
    line-height: 0.95;
    letter-spacing: -0.06em;
  }

  .builder-hero p {
    max-width: 720px;
    margin: 0;
    color: #475569;
    font-size: 19px;
    line-height: 1.8;
  }

  .builder-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-top: 32px;
  }

  .builder-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 15px 24px;
    border-radius: 999px;
    font-weight: 700;
    text-decoration: none;
  }

  .builder-button--primary {
    background: #111827;
    color: #ffffff;
  }

  .builder-button--secondary {
    border: 1px solid rgba(15, 23, 42, 0.12);
    background: rgba(255, 255, 255, 0.88);
    color: #0f172a;
  }

  .builder-section {
    padding: 40px 0 88px;
  }

  .builder-grid {
    display: grid;
    gap: 24px;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  }

  .builder-card {
    padding: 28px;
    border: 1px solid rgba(148, 163, 184, 0.22);
    border-radius: 28px;
    background: #ffffff;
    box-shadow: 0 24px 80px rgba(15, 23, 42, 0.06);
  }

  .builder-card h3 {
    margin: 0 0 10px;
    font-size: 24px;
    letter-spacing: -0.03em;
  }

  .builder-card p {
    margin: 0;
    color: #475569;
    line-height: 1.7;
  }

  .builder-stack {
    display: grid;
    gap: 24px;
  }

  .builder-band {
    padding: 88px 0;
    background: #0f172a;
    color: #f8fafc;
  }

  .builder-band p {
    max-width: 720px;
    margin: 0;
    color: #cbd5e1;
    line-height: 1.8;
  }

  .builder-empty {
    padding: 96px 0;
  }

  @media (max-width: 768px) {
    .builder-hero {
      padding-top: 88px;
    }
  }
`;

const EMPTY_PAGE_SECTION_HTML = `
  <section class="builder-empty">
    <div class="builder-shell">
      <div class="builder-kicker">Draft page</div>
      <h1 style="margin: 24px 0 16px; font-size: clamp(2.8rem, 7vw, 4.6rem); line-height: 0.98; letter-spacing: -0.05em;">
        Start shaping the page.
      </h1>
      <p style="max-width: 720px; margin: 0; color: #475569; font-size: 18px; line-height: 1.8;">
        This frame is ready for real sections, layout controls, and live page editing in the next step.
      </p>
    </div>
  </section>
`;

export function createMarkupSection(
  name: string,
  html: string,
  css?: string,
): MarkupSectionNode {
  return {
    id: crypto.randomUUID(),
    kind: "markup",
    name,
    html,
    css,
  };
}

export function createEmptyPageSource(): StructuredPageSource {
  return {
    version: 1,
    sections: [],
  };
}

function normalizeSectionCss(sections: SectionNode[]) {
  return sections
    .map((section) => section.css?.trim())
    .filter((value): value is string => Boolean(value))
    .join("\n\n");
}

export function compilePageRuntime(source: StructuredPageSource) {
  const sections = source.sections.length
    ? source.sections
    : [createMarkupSection("Blank page", EMPTY_PAGE_SECTION_HTML)];
  const runtimeHtml = sections.map((section) => section.html.trim()).join("\n\n");
  const sectionCss = normalizeSectionCss(sections);

  return {
    runtimeHtml,
    runtimeCss: sectionCss
      ? `${BASE_RUNTIME_CSS}\n\n${sectionCss}`
      : BASE_RUNTIME_CSS,
  };
}
