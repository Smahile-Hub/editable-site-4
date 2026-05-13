import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import { createSectionSeedElements } from "@/lib/pages/source";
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
  resolveElementFrame,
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
function fontWeight(value: string) {
  return WEIGHT[value] ?? (Number(value) || 400);
}

function buildMaskClipPath(
  elementFrame: { x: number; y: number; width: number; height: number },
  maskFrame?: { x: number; y: number; width: number; height: number },
) {
  if (!maskFrame) return undefined;
  const left = Math.max(elementFrame.x, maskFrame.x);
  const top = Math.max(elementFrame.y, maskFrame.y);
  const right = Math.min(elementFrame.x + elementFrame.width, maskFrame.x + maskFrame.width);
  const bottom = Math.min(elementFrame.y + elementFrame.height, maskFrame.y + maskFrame.height);
  if (right <= left || bottom <= top) return "inset(50%)";
  return `inset(${top - elementFrame.y}px ${elementFrame.x + elementFrame.width - right}px ${elementFrame.y + elementFrame.height - bottom}px ${left - elementFrame.x}px)`;
}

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
  const maskTarget = el.maskElementId
    ? allElements?.find((candidate) =>
        candidate.id === el.maskElementId &&
        candidate.id !== el.id &&
        candidate.sectionId === el.sectionId)
    : undefined;
  const containerStyle = {
    ...elementContainerStyle(el, viewport, containerWidth),
    clipPath: buildMaskClipPath(
      resolveElementFrame(el, viewport, containerWidth),
      maskTarget ? resolveElementFrame(maskTarget, viewport, containerWidth) : undefined,
    ),
  };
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
          opacity: (override?.fillOpacity ?? el.fillOpacity ?? 1) * (containerStyle.opacity as number),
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
          fontFamily: override?.fontFamily ?? el.fontFamily ?? "inherit",
          fontWeight: fontWeight(override?.fontWeight ?? el.fontWeight),
          fontStyle: override?.fontStyle ?? el.fontStyle ?? "normal",
          letterSpacing: override?.letterSpacing ?? el.letterSpacing,
          textDecoration: override?.textDecoration ?? el.textDecoration ?? "none",
          textTransform: override?.textTransform ?? el.textTransform ?? "none",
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
          opacity: (override?.fillOpacity ?? el.fillOpacity ?? 1) * (containerStyle.opacity as number),
          color: override?.textColor ?? el.textColor,
          borderRadius: override?.borderRadius ?? el.borderRadius,
          fontSize: override?.fontSize ?? el.fontSize,
          fontFamily: override?.fontFamily ?? el.fontFamily ?? "sans-serif",
          fontWeight: fontWeight(override?.fontWeight ?? el.fontWeight),
          fontStyle: override?.fontStyle ?? el.fontStyle ?? "normal",
          letterSpacing: override?.letterSpacing ?? el.letterSpacing,
          textDecoration: override?.textDecoration ?? el.textDecoration ?? "none",
          border:
            (override?.borderWidth ?? el.borderWidth) > 0
              ? `${override?.borderWidth ?? el.borderWidth}px solid ${override?.borderColor ?? el.borderColor}`
              : "none",
          boxSizing: "border-box",
        }}
      >
        {el.label}
      </a>
    );
  }

  if (el.type === "vector") {
    const d = el.points
      .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x * 100} ${point.y * 100}`)
      .join(" ");
    return (
      <div key={el.id} {...elAttr} style={containerStyle}>
        <svg aria-hidden="true" preserveAspectRatio="none" style={{ display: "block", height: "100%", width: "100%" }} viewBox="0 0 100 100">
          <path
            data-el-inner="vector"
            d={`${d}${el.closed ? " Z" : ""}`}
            fill={override?.fill ?? el.fill}
            fillOpacity={override?.fillOpacity ?? el.fillOpacity ?? 1}
            stroke={(override?.borderWidth ?? el.borderWidth) > 0 ? override?.borderColor ?? el.borderColor : "none"}
            strokeWidth={override?.borderWidth ?? el.borderWidth}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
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
  const customCss = "customCss" in page.source ? page.source.customCss : undefined;
  const customJs = "customJs" in page.source ? page.source.customJs : undefined;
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
            const storedScoped = sectionedElements.get(section.id) ?? [];
            const fallbackScoped =
              storedScoped.length === 0 && section.type !== "navbar" && section.type !== "hero"
                ? createSectionSeedElements(section, 1440)
                : [];
            const scoped = [...storedScoped, ...fallbackScoped].sort(
              (a, b) => a.zIndex - b.zIndex,
            );
            const elementViewport = mode === "admin-frame" ? viewport : undefined;

            const clipChildren =
              section.type === "navbar" ? false : props.clipChildren !== false;

            return (
              <div
                key={section.id}
                className={clipChildren ? "relative overflow-hidden" : "relative overflow-visible"}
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
                  <div className={clipChildren ? "pointer-events-none absolute inset-0 overflow-hidden" : "pointer-events-none absolute inset-0 overflow-visible"}>
                    <div className="pointer-events-auto relative">
                      {scoped.map((el) => renderElement(el, elementViewport, 1440, elements))}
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
                  .map((el) => renderElement(el, mode === "admin-frame" ? viewport : undefined, 1440, elements))}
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

      {/* Custom CSS per page */}
      {customCss && <style>{customCss}</style>}

      {/* Custom JS per page — public only, not injected in admin preview */}
      {customJs && mode === "public" && (
        <script dangerouslySetInnerHTML={{ __html: customJs }} />
      )}
    </main>
  );
}
