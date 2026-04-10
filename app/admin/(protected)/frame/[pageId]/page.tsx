import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";

import { PageRenderer } from "@/components/public/page-renderer";
import type { FrameViewportPreset } from "@/lib/editor/types";
import { pageStore } from "@/lib/pages/page-store";

type FramePageProps = {
  params: Promise<{
    pageId: string;
  }>;
  searchParams: Promise<{
    viewport?: string;
  }>;
};

function normalizeViewport(value: string | undefined): FrameViewportPreset {
  return value === "tablet" || value === "mobile" ? value : "desktop";
}

export default async function AdminFramePage({
  params,
  searchParams,
}: FramePageProps) {
  noStore();

  const { pageId } = await params;
  const { viewport } = await searchParams;
  const page = await pageStore.getPageById(pageId);

  if (!page) {
    notFound();
  }

  return (
    <PageRenderer
      mode="admin-frame"
      page={page}
      viewport={normalizeViewport(viewport)}
    />
  );
}
