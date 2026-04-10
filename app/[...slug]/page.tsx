import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageRenderer } from "@/components/public/page-renderer";
import { pageStore } from "@/lib/pages/page-store";

type PageProps = {
  params: Promise<{
    slug: string[];
  }>;
};

function joinSlug(segments: string[]) {
  return segments.join("/");
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  noStore();

  const { slug } = await params;
  const page = await pageStore.getPublishedPageBySlug(joinSlug(slug));

  return {
    title: page?.title ?? "Page not found",
    description: "A public page rendered from saved GrapesJS content.",
  };
}

export default async function DynamicPage({ params }: PageProps) {
  noStore();

  const { slug } = await params;
  const page = await pageStore.getPublishedPageBySlug(joinSlug(slug));

  if (!page) {
    notFound();
  }

  return <PageRenderer page={page} />;
}
