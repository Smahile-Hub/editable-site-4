import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { pageStore } from "@/lib/pages/page-store";

export async function GET(request: NextRequest) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const pages = await pageStore.listPages();

  return NextResponse.json({ pages });
}

export async function POST(request: NextRequest) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const body = await request.json().catch(() => null);

  try {
    const page = await pageStore.createPage({
      title: typeof body?.title === "string" ? body.title : undefined,
      slug: typeof body?.slug === "string" ? body.slug : undefined,
    });

    return NextResponse.json({ page }, { status: 201 });
  } catch (error) {
    return errorJson(error, 400);
  }
}
