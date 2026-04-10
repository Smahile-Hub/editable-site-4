import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { pageStore } from "@/lib/pages/page-store";

type RouteContext = {
  params: Promise<{
    pageId: string;
  }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const { pageId } = await context.params;
  const page = await pageStore.getPageById(pageId);

  if (!page) {
    return NextResponse.json({ error: "Page not found." }, { status: 404 });
  }

  return NextResponse.json({ page });
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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

  try {
    const page = await pageStore.updatePageMetadata(pageId, {
      title: typeof body?.title === "string" ? body.title : undefined,
      slug: typeof body?.slug === "string" ? body.slug : undefined,
      status:
        body?.status === "draft" || body?.status === "published"
          ? body.status
          : undefined,
    });

    return NextResponse.json({ page });
  } catch (error) {
    return errorJson(error, 400);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const { pageId } = await context.params;
  const existingPage = await pageStore.getPageById(pageId);

  if (!existingPage) {
    return NextResponse.json({ error: "Page not found." }, { status: 404 });
  }

  await pageStore.deletePage(pageId);

  return NextResponse.json({ success: true });
}
