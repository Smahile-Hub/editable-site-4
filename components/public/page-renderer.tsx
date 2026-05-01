import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import type {
  PageDocument,
  FreeElement,
} from "@/lib/pages/types";
import { getSourceSections, getSourceElements } from "@/lib/pages/types";
import { AnimationRunner } from "@/lib/pages/animation-runner";
import type { FrameViewportPreset } from "@/lib/editor/types";
import {
  buildResponsiveCssForElement,
  resolveElementBox,
} from "@/lib/pages/element-responsive";
import { buildElementVisualStyle } from "@/lib/pages/element-visual";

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

function elementContainerStyle(
  el: FreeElement,
  viewport?: FrameViewportPreset,
  containerWidth = 1440,
): React.CSSProperties {
  const box = resolveElementBox(el, viewport, containerWidth);
  return {
    position: "absolute",
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    zIndex: el.zIndex + 10,
    opacity: box.opacity,
    ...buildElementVisualStyle(el, box.override),
  };
}

function renderElement(
  el: FreeElement,
  viewport?: FrameViewportPreset,
  containerWidth = 1440,
  allElements?: FreeElement[],
) {
  void allElements; // reserved for future use

  // Resolve navigate href from the first click→navigate interaction
  const navigateIx = el.interactions.find(
    (ix) => ix.trigger === "click" && ix.action === "navigate",
  );
  const interactionHref = navigateIx?.targetSlug
    ? `/${navigateIx.targetSlug === "home" ? "" : navigateIx.targetSlug}`
    : undefined;

  // Build data-interactions for the animation runner (only on public pages)
  const animatableIx = el.interactions.filter((ix) => ix.effect);
  const interactionsAttr =
    animatableIx.length > 0 ? JSON.stringify(animatableIx) : undefined;

  const box = resolveElementBox(el, viewport, containerWidth);
  if (box.hidden) {
    return null;
  }

  const override = box.override;
  const containerStyle = elementContainerStyle(el, viewport, containerWidth);
  const elAttr = {
    "data-el-id": el.id,
    ...(interactionsAttr ? { "data-interactions": interactionsAttr } : {}),
  } as const;

  if (el.type === "rectangle") {
    const bgImageUrl = override?.backgroundImageUrl ?? el.backgroundImageUrl;
    const bgFit = override?.backgroundImageFit ?? el.backgroundImageFit ?? "cover";
    const bgPosition = override?.backgroundImagePosition ?? el.backgroundImagePosition ?? "center";

    return (
      <div
        key={el.id}
        {...elAttr}
        style={{
          ...containerStyle,
          background: override?.fill ?? el.fill,
          backgroundImage: bgImageUrl?.trim() ? `url("${bgImageUrl}")` : undefined,
          backgroundPosition: bgImageUrl?.trim() ? bgPosition : undefined,
          backgroundRepeat: bgImageUrl?.trim() ? "no-repeat" : undefined,
          backgroundSize: bgImageUrl?.trim() ? bgFit : undefined,
          border:
            (override?.borderWidth ?? el.borderWidth) > 0
              ? `${override?.borderWidth ?? el.borderWidth}px solid ${override?.borderColor ?? el.borderColor}`
              : "none",
          borderRadius: override?.borderRadius ?? el.borderRadius,
          boxSizing: "border-box",
        }}
      />
    );
  }

  if (el.type === "text") {
    const href = interactionHref ?? (el.href && el.href !== "#" ? el.href : undefined);
    const inner = (
      <div
        style={{
          width: "100%",
          height: "100%",
          fontSize: override?.fontSize ?? el.fontSize,
          fontWeight: WEIGHT[override?.fontWeight ?? el.fontWeight] ?? 400,
          color: override?.color ?? el.color,
          textAlign: override?.textAlign ?? el.textAlign,
          lineHeight: override?.lineHeight ?? el.lineHeight,
          overflow: "hidden",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
        }}
        data-el-inner="text"
      >
        {el.content}
      </div>
    );
    if (href) {
      return (
        <a key={el.id} {...elAttr} href={href} style={{ ...containerStyle, textDecoration: "none" }}>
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
        data-el-inner="image"
        style={{
          width: "100%",
          height: "100%",
          objectFit: override?.objectFit ?? el.objectFit,
          objectPosition: override?.objectPosition ?? el.objectPosition ?? "center",
          borderRadius: override?.borderRadius ?? el.borderRadius,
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
          background: override?.fill ?? el.fill,
          color: override?.textColor ?? el.textColor,
          borderRadius: override?.borderRadius ?? el.borderRadius,
          fontSize: override?.fontSize ?? el.fontSize,
          fontWeight: WEIGHT[override?.fontWeight ?? el.fontWeight] ?? 600,
          border:
            (override?.borderWidth ?? el.borderWidth) > 0
              ? `${override?.borderWidth ?? el.borderWidth}px solid ${override?.borderColor ?? el.borderColor}`
              : "none",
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
    const FRAME_W = 1440;
    return elements.map((el) => buildResponsiveCssForElement(el, FRAME_W)).join("");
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
            if (props.visible === false) {
              return null;
            }
            const label = definition.getLayerTitle(props);
            const scoped = [...(sectionedElements.get(section.id) ?? [])].sort(
              (a, b) => a.zIndex - b.zIndex,
            );
            const elementViewport = mode === "admin-frame" ? viewport : undefined;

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
                      {scoped.map((el) => renderElement(el, elementViewport, 1440))}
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
                  .map((el) => renderElement(el, mode === "admin-frame" ? viewport : undefined, 1440))}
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

      {/* Element animation runner — activates scroll/hover/click/load effects */}
      {mode === "public" && <AnimationRunner />}
    </main>
  );
}
