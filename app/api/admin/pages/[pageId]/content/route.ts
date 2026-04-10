import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { pageStore } from "@/lib/pages/page-store";
import { isStructuredPageSource } from "@/lib/pages/validation";

type RouteContext = {
  params: Promise<{
    pageId: string;
  }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const { pageId } = await context.params;
  const existingPage = await pageStore.getPageById(pageId);

  if (!existingPage) {
    return NextResponse.json({ error: "Page not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);

  if (!isStructuredPageSource(body?.source)) {
    return NextResponse.json(
      { error: "A valid section-based page source is required." },
      { status: 400 },
    );
  }

  try {
    const page = await pageStore.savePageContent(pageId, {
      source: body.source,
    });

    return NextResponse.json({ page });
  } catch (error) {
    return errorJson(error, 400);
  }
}
