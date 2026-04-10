import "server-only";

import crypto from "node:crypto";

import type { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const ADMIN_COOKIE_NAME = "open_builder_admin_session";

function getAdminPassword() {
  return process.env.ADMIN_PASSWORD ?? "admin";
}

function getAdminSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET ?? "open-builder-local-session";
}

export function verifyAdminPassword(password: string) {
  return password === getAdminPassword();
}

export function getAdminSessionToken() {
  return crypto
    .createHash("sha256")
    .update(`${getAdminSessionSecret()}:${getAdminPassword()}`)
    .digest("hex");
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();

  return cookieStore.get(ADMIN_COOKIE_NAME)?.value === getAdminSessionToken();
}

export async function requireAdminSession() {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
}

export function isAdminRequestAuthorized(request: NextRequest) {
  return request.cookies.get(ADMIN_COOKIE_NAME)?.value === getAdminSessionToken();
}
