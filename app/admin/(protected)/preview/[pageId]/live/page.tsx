import { unstable_noStore as noStore } from "next/cache";
import { notFound } from "next/navigation";

import { PageRenderer } from "@/components/public/page-renderer";
import { pageStore } from "@/lib/pages/page-store";

type PreviewLivePageProps = {
  params: Promise<{ pageId: string }>;
};

export default async function PreviewLivePage({
  params,
}: PreviewLivePageProps) {
  noStore();

  const { pageId } = await params;
  const page = await pageStore.getPageById(pageId);

  if (!page) {
    notFound();
  }

  return <PageRenderer page={page} mode="public" />;
}
