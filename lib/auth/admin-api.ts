import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { isAdminRequestAuthorized } from "./admin";

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unexpected error.";
}

export function errorJson(error: unknown, status = 400) {
  return NextResponse.json({ error: getErrorMessage(error) }, { status });
}

export function assertAdminApiRequest(request: NextRequest) {
  if (isAdminRequestAuthorized(request)) {
    return null;
  }

  return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
}
