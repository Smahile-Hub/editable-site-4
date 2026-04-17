import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";

import { FRAME_VIEWPORTS, getFrameWidthForViewport } from "@/lib/editor/constants";
import type { FrameViewportPreset } from "@/lib/editor/types";
import { slugToPath } from "@/lib/pages/slug";
import { pageStore } from "@/lib/pages/page-store";

type PreviewPageProps = {
  params: Promise<{ pageId: string }>;
  searchParams: Promise<{ viewport?: string }>;
};

function isViewportPreset(value: string | undefined): value is FrameViewportPreset {
  return value === "desktop" || value === "tablet" || value === "mobile";
}

export default async function PreviewPage({
  params,
  searchParams,
}: PreviewPageProps) {
  noStore();

  const { pageId } = await params;
  const { viewport: rawViewport } = await searchParams;
  const viewport = isViewportPreset(rawViewport) ? rawViewport : "desktop";
  const page = await pageStore.getPageById(pageId);

  if (!page) {
    notFound();
  }

  const previewWidth = getFrameWidthForViewport(viewport);
  const liveHref = page.status === "published" ? slugToPath(page.slug) : null;

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#dce6f5,#eef2f7)] text-slate-950">
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col px-4 py-4 md:px-6">
        <div className="mb-4 flex flex-col gap-4 rounded-[28px] border border-black/8 bg-white/78 px-5 py-4 shadow-[0_24px_70px_rgba(15,23,42,0.12)] backdrop-blur md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              Live preview
            </p>
            <h1 className="mt-1 truncate text-lg font-semibold text-slate-950">
              {page.title}
            </h1>
            <p className="mt-1 truncate text-sm text-slate-500">
              {slugToPath(page.slug)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-full border border-black/8 bg-black/5 p-1">
              {(["desktop", "tablet", "mobile"] as FrameViewportPreset[]).map((vp) => (
                <a
                  key={vp}
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition ${
                    viewport === vp
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                  href={`/admin/preview/${pageId}?viewport=${vp}`}
                >
                  <span>{FRAME_VIEWPORTS[vp].shortLabel}</span>
                  <span className="hidden sm:inline">{FRAME_VIEWPORTS[vp].label}</span>
                </a>
              ))}
            </div>

            {liveHref && (
              <a
                className="inline-flex items-center rounded-full border border-black/8 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
                href={liveHref}
                rel="noreferrer"
                target="_blank"
              >
                Open published page
              </a>
            )}
          </div>
        </div>

        <div className="flex-1 rounded-[32px] border border-black/8 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.75),rgba(241,245,249,0.78))] p-4 shadow-[0_36px_120px_rgba(15,23,42,0.14)]">
          <div className="mb-3 flex items-center justify-between gap-3 px-1">
            <p className="text-xs text-slate-500">
              This is a true browser preview. Switch viewport sizes here or resize the window to test responsiveness.
            </p>
            <span className="shrink-0 rounded-full border border-black/8 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-600">
              {FRAME_VIEWPORTS[viewport].label} • {previewWidth}px
            </span>
          </div>

          <div className="flex h-[calc(100vh-180px)] min-h-[620px] items-start justify-center overflow-auto rounded-[28px] border border-black/10 bg-[#cdd9eb] p-4">
            <iframe
              className="rounded-[24px] border border-black/10 bg-white shadow-[0_36px_110px_rgba(15,23,42,0.18)]"
              src={`/admin/preview/${pageId}/live`}
              style={{
                width: viewport === "desktop" ? "100%" : previewWidth,
                maxWidth: previewWidth,
                height: "100%",
              }}
              title={`${page.title} live preview`}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
