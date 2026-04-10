import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { pageStore } from "@/lib/pages/page-store";

type RouteContext = {
  params: Promise<{
    pageId: string;
  }>;
};

export async function POST(request: NextRequest, context: RouteContext) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const { pageId } = await context.params;
  const existingPage = await pageStore.getPageById(pageId);

  if (!existingPage) {
    return NextResponse.json({ error: "Page not found." }, { status: 404 });
  }

  try {
    const page = await pageStore.unpublishPage(pageId);

    return NextResponse.json({ page });
  } catch (error) {
    return errorJson(error, 400);
  }
}
