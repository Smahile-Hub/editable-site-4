import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import type {
  PageDocument,
  FreeElement,
  MobileOverride,
  DesktopOverride,
} from "@/lib/pages/types";
import { getSourceSections, getSourceElements } from "@/lib/pages/types";
import type { FrameViewportPreset } from "@/lib/editor/types";

type PageRendererMode = "public" | "admin-frame";

type PageRendererProps = {
  mode?: PageRendererMode;
  page: PageDocument;
  viewport?: FrameViewportPreset;
};

// ─── Element style builders ───────────────────────────────────────────────────

const WEIGHT: Record<string, number> = {
  normal: 400, medium: 500, semibold: 600, bold: 700,
};

function elementContainerStyle(el: FreeElement): React.CSSProperties {
  // Section-scoped elements use % positioning so they adapt to the
  // rendered viewport width automatically (desktop / tablet / mobile).
  const usePct = !!(el.sectionId && el.xPct !== undefined);
  return {
    position: "absolute",
    left: usePct ? `${(el.xPct! * 100).toFixed(3)}%` : el.x,
    top: el.y,
    width: usePct
      ? `${((el.widthPct ?? 0) * 100).toFixed(3)}%`
      : el.width,
    height: el.height,
    zIndex: el.zIndex + 10,
    opacity: el.opacity,
  };
}

// ─── Mobile CSS generation ────────────────────────────────────────────────────

function buildMobileCss(mobile: MobileOverride, elId: string, usePct: boolean, containerWidth: number): string {
  const rules: string[] = [];

  if (mobile.visible === false) {
    rules.push("display:none!important");
  } else {
    if (mobile.x !== undefined) {
      if (usePct) {
        rules.push(`left:${((mobile.x / containerWidth) * 100).toFixed(3)}%`);
      } else {
        rules.push(`left:${mobile.x}px`);
      }
    }
    if (mobile.y !== undefined) rules.push(`top:${mobile.y}px`);
    if (mobile.width !== undefined) {
      if (usePct) {
        rules.push(`width:${((mobile.width / containerWidth) * 100).toFixed(3)}%`);
      } else {
        rules.push(`width:${mobile.width}px`);
      }
    }
    if (mobile.height !== undefined) rules.push(`height:${mobile.height}px`);
  }

  if (!rules.length) return "";
  return `@media(max-width:767px){[data-el-id="${elId}"]{${rules.join(";")}}}\n`;
}

function buildDesktopCss(desktop: DesktopOverride, elId: string): string {
  if (desktop.visible !== false) return "";
  return `@media(min-width:768px){[data-el-id="${elId}"]{display:none!important}}\n`;
}

function renderElement(el: FreeElement, allElements?: FreeElement[]) {
  void allElements; // reserved for future use

  // Resolve interaction href
  const interaction = el.interactions[0];
  const interactionHref = interaction?.action === "navigate"
    ? interaction.targetSlug
      ? `/${interaction.targetSlug === "home" ? "" : interaction.targetSlug}`
      : undefined
    : undefined;

  const containerStyle = elementContainerStyle(el);
  const elAttr = { "data-el-id": el.id } as const;

  if (el.type === "rectangle") {
    return (
      <div
        key={el.id}
        {...elAttr}
        style={{
          ...containerStyle,
          background: el.fill,
          border: el.borderWidth > 0 ? `${el.borderWidth}px solid ${el.borderColor}` : "none",
          borderRadius: el.borderRadius,
          boxSizing: "border-box",
        }}
      />
    );
  }

  if (el.type === "text") {
    const inner = (
      <div
        style={{
          width: "100%",
          height: "100%",
          fontSize: el.fontSize,
          fontWeight: WEIGHT[el.fontWeight] ?? 400,
          color: el.color,
          textAlign: el.textAlign,
          lineHeight: el.lineHeight,
          overflow: "hidden",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
      >
        {el.content}
      </div>
    );
    if (interactionHref) {
      return (
        <a key={el.id} {...elAttr} href={interactionHref} style={{ ...containerStyle, textDecoration: "none" }}>
          {inner}
        </a>
      );
    }
    return <div key={el.id} {...elAttr} style={containerStyle}>{inner}</div>;
  }

  if (el.type === "image") {
    const img = el.src ? (
      <img
        alt={el.alt}
        src={el.src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: el.objectFit,
          borderRadius: el.borderRadius,
          display: "block",
        }}
      />
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: el.borderRadius,
          background: "#e2e8f0",
        }}
      />
    );
    if (interactionHref) {
      return (
        <a key={el.id} {...elAttr} href={interactionHref} style={containerStyle}>
          {img}
        </a>
      );
    }
    return <div key={el.id} {...elAttr} style={containerStyle}>{img}</div>;
  }

  if (el.type === "button") {
    const href = interactionHref ?? (el.href && el.href !== "#" ? el.href : undefined);
    return (
      <a
        key={el.id}
        {...elAttr}
        href={href ?? "#"}
        style={{
          ...containerStyle,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: el.fill,
          color: el.textColor,
          borderRadius: el.borderRadius,
          fontSize: el.fontSize,
          fontWeight: WEIGHT[el.fontWeight] ?? 600,
          border: el.borderWidth > 0 ? `${el.borderWidth}px solid ${el.borderColor}` : "none",
          boxSizing: "border-box",
          textDecoration: "none",
          fontFamily: "sans-serif",
        }}
      >
        {el.label}
      </a>
    );
  }

  return null;
}

// ─── Empty state ──────────────────────────────────────────────────────────────

function EmptyPageState() {
  return (
    <section className="bg-white">
      <div className="mx-auto flex min-h-[70vh] max-w-5xl items-center justify-center px-6 py-20">
        <div className="w-full max-w-2xl rounded-[32px] border border-dashed border-slate-300 bg-slate-50 px-8 py-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            Blank page
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            Start building in the admin editor.
          </h1>
        </div>
      </div>
    </section>
  );
}

// ─── Renderer ─────────────────────────────────────────────────────────────────

export function PageRenderer({
  mode = "public",
  page,
  viewport = "desktop",
}: PageRendererProps) {
  const sections = getSourceSections(page.source);
  const elements = getSourceElements(page.source);
  const hasContent = sections.length > 0 || elements.length > 0;

  const hasFadeTransition = elements.some((el) =>
    el.interactions.some((interaction) => interaction.transition === "fade"),
  );

  // Split elements: section-scoped vs page-level
  const sectionedElements = new Map<string, typeof elements>();
  const pageElements: typeof elements = [];
  for (const el of elements) {
    if (el.sectionId) {
      const arr = sectionedElements.get(el.sectionId) ?? [];
      arr.push(el);
      sectionedElements.set(el.sectionId, arr);
    } else {
      pageElements.push(el);
    }
  }

  // Build mobile override CSS once for all elements that need it
  const mobileCssBlock = (() => {
    const FRAME_W = 1440; // reference desktop width for px→% conversion
    let css = "";
    for (const el of elements) {
      if (!el.mobile) continue;
      const usePct = !!(el.sectionId && el.xPct !== undefined);
      css += buildMobileCss(el.mobile, el.id, usePct, FRAME_W);
    }
    for (const el of elements) {
      if (!el.desktop) continue;
      css += buildDesktopCss(el.desktop, el.id);
    }
    return css;
  })();

  return (
    <main
      className="cms-rendered-page relative min-h-screen bg-white text-slate-950"
      data-frame-viewport={viewport}
      data-page-id={page.id}
      data-render-mode={mode}
    >
      {hasContent ? (
        <>
          {/* Sections — normal document flow, each carrying its own scoped elements */}
          {sections.map((section) => {
            const definition = getSectionDefinition(section.type);
            const props = mergeSectionProps(definition.defaultProps, section.props);
            const label = definition.getLayerTitle(props);
            const scoped = [...(sectionedElements.get(section.id) ?? [])].sort(
              (a, b) => a.zIndex - b.zIndex,
            );

            return (
              <div
                key={section.id}
                className="relative"
                data-page-id={page.id}
                data-section-id={section.id}
                data-section-label={label}
                data-section-type={section.type}
              >
                {definition.render(props, {
                  viewport: mode === "admin-frame" ? viewport : undefined,
                })}
                {/* Elements scoped to this section — positioned relative to section top */}
                {scoped.length > 0 && (
                  <div className="pointer-events-none absolute inset-0 overflow-visible">
                    <div className="pointer-events-auto relative">
                      {scoped.map((el) => renderElement(el))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Page-level free elements — no sectionId, positioned relative to the page */}
          {pageElements.length > 0 && (
            <div className="pointer-events-none absolute inset-0">
              <div className="pointer-events-auto relative" style={{ minHeight: "100%" }}>
                {[...pageElements]
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((el) => renderElement(el))}
              </div>
            </div>
          )}
        </>
      ) : (
        <EmptyPageState />
      )}

      {/* Mobile override styles (visibility / position per element) */}
      {mobileCssBlock && <style>{mobileCssBlock}</style>}

      {/* Prototype fade-in transition */}
      {hasFadeTransition && mode === "public" && (
        <style>{`
          @keyframes cms-fadein { from { opacity:0 } to { opacity:1 } }
          .cms-rendered-page { animation: cms-fadein 0.25s ease-out; }
        `}</style>
      )}
    </main>
  );
}
