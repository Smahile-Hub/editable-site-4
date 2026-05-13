import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { pageStore } from "@/lib/pages/page-store";
import { getSourceSections } from "@/lib/pages/types";
import type { CanvasPageSource } from "@/lib/pages/types";

// PUT /api/admin/pages/sync-navbar
// Body: { props: Record<string, unknown> }
// Copies the provided navbar props to every page that has a navbar section.
export async function PUT(request: NextRequest) {
  const authError = assertAdminApiRequest(request);
  if (authError) return authError;

  const body = (await request.json().catch(() => null)) as {
    props?: Record<string, unknown>;
  } | null;

  if (!body?.props || typeof body.props !== "object") {
    return NextResponse.json({ error: "Missing props." }, { status: 400 });
  }

  const newNavbarProps = Object.fromEntries(
    Object.entries(body.props).filter(
      ([key]) => key !== "editor" && key !== "viewport",
    ),
  );

  try {
    const summaries = await pageStore.listPages();

    const updatedPages = (
      await Promise.all(
        summaries.map(async (summary) => {
          const page = await pageStore.getPageById(summary.id);
          if (!page) return null;

          const sections = getSourceSections(page.source);
          const navbarSection = sections.find((s) => s.type === "navbar");
          if (!navbarSection) return null;

          const updatedSections = sections.map((s) =>
            s.type === "navbar"
              ? { ...s, props: { ...s.props, ...newNavbarProps } }
              : s,
          );

          const isCanvas =
            "version" in page.source &&
            (page.source as CanvasPageSource).version === 3;
          const updatedSource = isCanvas
            ? { ...(page.source as CanvasPageSource), sections: updatedSections }
            : { ...page.source, sections: updatedSections };

          const updatedPage = await pageStore.savePageContent(page.id, {
            source: updatedSource,
          });

          return { id: updatedPage.id, updatedAt: updatedPage.updatedAt };
        }),
      )
    ).filter((page) => page !== null);

    return NextResponse.json({
      updatedCount: updatedPages.length,
      updatedPages,
    });
  } catch (error) {
    return errorJson(error, 500);
  }
}
