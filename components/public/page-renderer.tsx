import { getSectionDefinition, mergeSectionProps } from "@/lib/pages/section-registry";
import type { PageDocument } from "@/lib/pages/types";
import type { FrameViewportPreset } from "@/lib/editor/types";

type PageRendererMode = "public" | "admin-frame";

type PageRendererProps = {
  mode?: PageRendererMode;
  page: PageDocument;
  viewport?: FrameViewportPreset;
};

function safeInlineScript(script: string) {
  return script.replace(/<\/script/gi, "<\\/script");
}

function buildFrameBridgeScript(pageId: string, viewport: FrameViewportPreset) {
  return safeInlineScript(`
    (() => {
      const getSections = () =>
        Array.from(document.querySelectorAll("[data-section-id]"))
          .map((element) => {
            const rect = element.getBoundingClientRect();
            const top = Math.round(rect.top + window.scrollY);
            const height = Math.ceil(rect.height);
            const sectionId = element.getAttribute("data-section-id");
            const sectionType = element.getAttribute("data-section-type");
            const sectionLabel = element.getAttribute("data-section-label");

            if (!sectionId || !sectionType || !sectionLabel || height <= 0) {
              return null;
            }

            return {
              id: sectionId,
              type: sectionType,
              label: sectionLabel,
              top,
              height,
            };
          })
          .filter(Boolean);

      const postLayout = () => {
        const body = document.body;
        const html = document.documentElement;
        const height = Math.ceil(
          Math.max(
            body?.scrollHeight || 0,
            body?.offsetHeight || 0,
            html?.clientHeight || 0,
            html?.scrollHeight || 0,
            html?.offsetHeight || 0
          )
        );

        window.parent.postMessage(
          {
            type: "cms-frame-layout",
            pageId: ${JSON.stringify(pageId)},
            viewport: ${JSON.stringify(viewport)},
            height,
            sections: getSections(),
          },
          window.location.origin
        );
      };

      const requestUpdate = () => window.requestAnimationFrame(postLayout);

      window.addEventListener("load", requestUpdate);
      window.addEventListener("resize", requestUpdate);

      if (document.fonts?.ready) {
        document.fonts.ready.then(requestUpdate).catch(() => undefined);
      }

      if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(requestUpdate);
        if (document.documentElement) {
          observer.observe(document.documentElement);
        }
        if (document.body) {
          observer.observe(document.body);
        }
      }

      requestUpdate();
    })();
  `);
}

function EmptyPageState() {
  return (
    <section className="bg-white">
      <div className="mx-auto flex min-h-[70vh] max-w-5xl items-center justify-center px-6 py-20">
        <div className="w-full max-w-2xl rounded-[32px] border border-dashed border-slate-300 bg-slate-50 px-8 py-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
            Blank page
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 md:text-4xl">
            Start with a section from the library.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base leading-8 text-slate-600">
            This page is ready for a hero, feature grid, testimonial, or any of
            the curated building blocks in the editor.
          </p>
        </div>
      </div>
    </section>
  );
}

export function PageRenderer({
  mode = "public",
  page,
  viewport = "desktop",
}: PageRendererProps) {
  const frameMode = mode === "admin-frame";

  return (
    <main
      className="cms-rendered-page min-h-screen bg-white text-slate-950"
      data-frame-viewport={viewport}
      data-page-id={page.id}
      data-render-mode={mode}
    >
      {page.source.sections.length ? (
        page.source.sections.map((section) => {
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
        })
      ) : (
        <EmptyPageState />
      )}

      {frameMode ? (
        <script
          dangerouslySetInnerHTML={{
            __html: buildFrameBridgeScript(page.id, viewport),
          }}
        />
      ) : null}
    </main>
  );
}
