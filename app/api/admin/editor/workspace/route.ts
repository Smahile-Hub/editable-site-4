import { NextRequest, NextResponse } from "next/server";

import { assertAdminApiRequest, errorJson } from "@/lib/auth/admin-api";
import { workspaceStore } from "@/lib/editor/workspace-store";
import type {
  EditorCamera,
  EditorFrameLayout,
  EditorWorkspaceDocument,
  FrameViewportPreset,
} from "@/lib/editor/types";
import { pageStore } from "@/lib/pages/page-store";

function isValidCamera(value: unknown): value is EditorCamera {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const camera = value as Record<string, unknown>;

  return (
    typeof camera.x === "number" &&
    Number.isFinite(camera.x) &&
    typeof camera.y === "number" &&
    Number.isFinite(camera.y) &&
    typeof camera.zoom === "number" &&
    Number.isFinite(camera.zoom)
  );
}

function isFrameViewportPreset(value: unknown): value is FrameViewportPreset {
  return value === "desktop" || value === "tablet" || value === "mobile";
}

function isValidFrame(value: unknown): value is EditorFrameLayout {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const frame = value as Record<string, unknown>;

  return (
    typeof frame.x === "number" &&
    Number.isFinite(frame.x) &&
    typeof frame.y === "number" &&
    Number.isFinite(frame.y) &&
    typeof frame.width === "number" &&
    Number.isFinite(frame.width) &&
    typeof frame.height === "number" &&
    Number.isFinite(frame.height) &&
    typeof frame.zIndex === "number" &&
    Number.isFinite(frame.zIndex) &&
    isFrameViewportPreset(frame.viewport)
  );
}

function normalizeWorkspaceDocument(value: unknown): EditorWorkspaceDocument | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const workspace = value as Record<string, unknown>;

  if (
    workspace.version !== 1 ||
    !isValidCamera(workspace.camera) ||
    !workspace.frames ||
    typeof workspace.frames !== "object" ||
    Array.isArray(workspace.frames) ||
    !Array.isArray(workspace.pageOrder)
  ) {
    return null;
  }

  const frames = workspace.frames as Record<string, unknown>;

  if (!Object.values(frames).every(isValidFrame)) {
    return null;
  }

  if (!workspace.pageOrder.every((pageId) => typeof pageId === "string")) {
    return null;
  }

  return {
    version: 1,
    camera: workspace.camera,
    frames: frames as Record<string, EditorFrameLayout>,
    pageOrder: workspace.pageOrder as string[],
  };
}

export async function GET(request: NextRequest) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const pages = await pageStore.listPages();
  const workspace = await workspaceStore.getWorkspace(pages);

  return NextResponse.json({ workspace });
}

export async function PATCH(request: NextRequest) {
  const authError = assertAdminApiRequest(request);

  if (authError) {
    return authError;
  }

  const body = await request.json().catch(() => null);
  const workspace = normalizeWorkspaceDocument(body?.workspace);

  if (!workspace) {
    return NextResponse.json(
      { error: "A complete workspace document is required." },
      { status: 400 },
    );
  }

  try {
    const pages = await pageStore.listPages();
    const savedWorkspace = await workspaceStore.saveWorkspace(workspace, pages);

    return NextResponse.json({ workspace: savedWorkspace });
  } catch (error) {
    return errorJson(error, 400);
  }
}
