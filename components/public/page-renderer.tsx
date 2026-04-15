import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import type { PageDocument, FreeElement } from "@/lib/pages/types";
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
  return {
    position: "absolute",
    left: el.x,
    top: el.y,
    width: el.width,
    height: el.height,
    zIndex: el.zIndex + 10,
    opacity: el.opacity,
  };
}

function renderElement(el: FreeElement) {
  // Resolve interaction href
  const interaction = el.interactions[0];
  const interactionHref = interaction?.action === "navigate"
    ? interaction.targetSlug
      ? `/${interaction.targetSlug === "home" ? "" : interaction.targetSlug}`
      : undefined
    : undefined;

  const containerStyle = elementContainerStyle(el);

  if (el.type === "rectangle") {
    return (
      <div
        key={el.id}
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
        <a key={el.id} href={interactionHref} style={{ ...containerStyle, textDecoration: "none" }}>
          {inner}
        </a>
      );
    }
    return <div key={el.id} style={containerStyle}>{inner}</div>;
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
        <a key={el.id} href={interactionHref} style={containerStyle}>
          {img}
        </a>
      );
    }
    return <div key={el.id} style={containerStyle}>{img}</div>;
  }

  if (el.type === "button") {
    const href = interactionHref ?? (el.href && el.href !== "#" ? el.href : undefined);
    return (
      <a
        key={el.id}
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

  return (
    <main
      className="cms-rendered-page relative min-h-screen bg-white text-slate-950"
      data-frame-viewport={viewport}
      data-page-id={page.id}
      data-render-mode={mode}
    >
      {hasContent ? (
        <>
          {/* Sections — normal document flow */}
          {sections.map((section) => {
            const definition = getSectionDefinition(section.type);
            const props = mergeSectionProps(definition.defaultProps, section.props);
            const label = definition.getLayerTitle(props);

            return (
              <div
                key={section.id}
                className="relative"
                data-page-id={page.id}
                data-section-id={section.id}
                data-section-label={label}
                data-section-type={section.type}
              >
                {definition.render(props)}
              </div>
            );
          })}

          {/* Free elements — absolutely positioned */}
          {elements.length > 0 && (
            <div className="pointer-events-none absolute inset-0">
              <div className="pointer-events-auto relative" style={{ minHeight: "100%" }}>
                {[...elements]
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((el) => renderElement(el))}
              </div>
            </div>
          )}
        </>
      ) : (
        <EmptyPageState />
      )}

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
