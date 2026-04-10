import { unstable_noStore as noStore } from "next/cache";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageRenderer } from "@/components/public/page-renderer";
import { pageStore } from "@/lib/pages/page-store";

export async function generateMetadata(): Promise<Metadata> {
  noStore();

  const page = await pageStore.getPublishedPageBySlug("home");

  return {
    title: page?.title ?? "Page not found",
    description: "A public page rendered from saved GrapesJS content.",
  };
}

export default async function HomePage() {
  noStore();

  const page = await pageStore.getPublishedPageBySlug("home");

  if (!page) {
    notFound();
  }

  return <PageRenderer page={page} />;
}
