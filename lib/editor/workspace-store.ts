import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";

import type { PageSummary } from "@/lib/pages/types";
import {
  assertWritableStorageConfigured,
  isBlobJsonStorageEnabled,
  readJsonBlob,
  writeJsonBlob,
} from "@/lib/storage/blob-json";

import {
  DEFAULT_EDITOR_CAMERA,
  DEFAULT_FRAME_HEIGHT,
  getFrameWidthForViewport,
  MAX_EDITOR_ZOOM,
  MIN_EDITOR_ZOOM,
} from "./constants";
import type {
  EditorCamera,
  EditorFrameLayout,
  EditorWorkspaceDocument,
  FrameViewportPreset,
} from "./types";

const WORKSPACE_STORAGE_DIR = path.join(process.cwd(), "data", "editor");
const WORKSPACE_STORAGE_FILE = path.join(
  WORKSPACE_STORAGE_DIR,
  "workspace.json",
);
const WORKSPACE_BLOB_PATH = "editor/workspace.json";

const FRAME_WIDTH = getFrameWidthForViewport("desktop");
const FRAME_HEIGHT = DEFAULT_FRAME_HEIGHT;
const FRAME_GAP_X = 240;
const FRAME_GAP_Y = 220;
const FRAME_COLUMNS = 3;

let initializeWorkspacePromise: Promise<void> | null = null;

function clampZoom(value: number) {
  return Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, value));
}

function createDefaultFrame(index: number): EditorFrameLayout {
  const column = index % FRAME_COLUMNS;
  const row = Math.floor(index / FRAME_COLUMNS);

  return {
    x: 220 + column * (FRAME_WIDTH + FRAME_GAP_X),
    y: 160 + row * (FRAME_HEIGHT + FRAME_GAP_Y),
    width: FRAME_WIDTH,
    height: FRAME_HEIGHT,
    zIndex: index + 1,
    viewport: "desktop",
  };
}

function isFrameViewportPreset(value: unknown): value is FrameViewportPreset {
  return value === "desktop" || value === "tablet" || value === "mobile";
}

function createDefaultWorkspace(pages: PageSummary[]): EditorWorkspaceDocument {
  const pageOrder = pages.map((page) => page.id);
  const frames = Object.fromEntries(
    pages.map((page, index) => [page.id, createDefaultFrame(index)]),
  );

  return {
    version: 1,
    camera: DEFAULT_EDITOR_CAMERA,
    frames,
    pageOrder,
  };
}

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

function normalizeFrame(value: EditorFrameLayout, fallback: EditorFrameLayout) {
  const viewport = isFrameViewportPreset(value.viewport)
    ? value.viewport
    : fallback.viewport;

  return {
    x: value.x,
    y: value.y,
    width: getFrameWidthForViewport(viewport),
    height: Math.max(360, value.height || fallback.height),
    zIndex: Math.max(1, Math.round(value.zIndex || fallback.zIndex)),
    viewport,
  };
}

function reconcileWorkspace(
  workspace: EditorWorkspaceDocument,
  pages: PageSummary[],
): EditorWorkspaceDocument {
  const pageIds = new Set(pages.map((page) => page.id));
  const existingOrder = workspace.pageOrder.filter((pageId) => pageIds.has(pageId));
  const missingPageIds = pages
    .map((page) => page.id)
    .filter((pageId) => !existingOrder.includes(pageId));
  const pageOrder = [...existingOrder, ...missingPageIds];

  const frames = Object.fromEntries(
    pageOrder.map((pageId, index) => {
      const fallback = createDefaultFrame(index);
      const existing = workspace.frames[pageId];

      return [pageId, existing ? normalizeFrame(existing, fallback) : fallback];
    }),
  );

  return {
    version: 1,
    camera: {
      x: workspace.camera.x,
      y: workspace.camera.y,
      zoom: clampZoom(workspace.camera.zoom),
    },
    frames,
    pageOrder,
  };
}

function parseWorkspaceDocument(value: unknown): EditorWorkspaceDocument | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const document = value as Record<string, unknown>;

  if (
    document.version !== 1 ||
    !isValidCamera(document.camera) ||
    !document.frames ||
    typeof document.frames !== "object" ||
    Array.isArray(document.frames) ||
    !Array.isArray(document.pageOrder)
  ) {
    return null;
  }

  const frames = document.frames as Record<string, unknown>;

  if (!Object.values(frames).every(isValidFrame)) {
    return null;
  }

  if (!document.pageOrder.every((value) => typeof value === "string")) {
    return null;
  }

  return {
    version: 1,
    camera: {
      x: document.camera.x,
      y: document.camera.y,
      zoom: document.camera.zoom,
    },
    frames: frames as Record<string, EditorFrameLayout>,
    pageOrder: document.pageOrder as string[],
  };
}

async function writeWorkspace(workspace: EditorWorkspaceDocument) {
  if (isBlobJsonStorageEnabled()) {
    await writeJsonBlob(WORKSPACE_BLOB_PATH, workspace);
    return;
  }

  assertWritableStorageConfigured();
  const temporaryPath = `${WORKSPACE_STORAGE_FILE}.${process.pid}.${Date.now()}.tmp`;

  await fs.writeFile(temporaryPath, JSON.stringify(workspace, null, 2), "utf8");
  await fs.rename(temporaryPath, WORKSPACE_STORAGE_FILE);
}

async function readWorkspaceFile() {
  const source = await fs.readFile(WORKSPACE_STORAGE_FILE, "utf8");
  return parseWorkspaceDocument(JSON.parse(source) as unknown);
}

async function readWorkspaceBlob() {
  const parsed = await readJsonBlob(WORKSPACE_BLOB_PATH);
  return parsed ? parseWorkspaceDocument(parsed) : null;
}

async function readWorkspace() {
  return isBlobJsonStorageEnabled()
    ? readWorkspaceBlob()
    : readWorkspaceFile();
}

async function getInitialWorkspace(pages: PageSummary[]) {
  const bundledWorkspace = await readWorkspaceFile().catch(() => null);
  return bundledWorkspace
    ? reconcileWorkspace(bundledWorkspace, pages)
    : createDefaultWorkspace(pages);
}

async function ensureWorkspaceReady(pages: PageSummary[]) {
  if (!initializeWorkspacePromise) {
    initializeWorkspacePromise = (async () => {
      if (isBlobJsonStorageEnabled()) {
        const workspace = await readWorkspaceBlob().catch(() => null);

        if (!workspace) {
          await writeWorkspace(await getInitialWorkspace(pages));
        }

        return;
      }

      await fs.mkdir(WORKSPACE_STORAGE_DIR, { recursive: true });

      try {
        await fs.access(WORKSPACE_STORAGE_FILE);
      } catch {
        assertWritableStorageConfigured();
        await writeWorkspace(createDefaultWorkspace(pages));
      }
    })();
  }

  await initializeWorkspacePromise;
}

export const workspaceStore = {
  async getWorkspace(pages: PageSummary[]) {
    await ensureWorkspaceReady(pages);

    const parsed = await readWorkspace().catch(() => null);
    const base = parsed ?? createDefaultWorkspace(pages);
    const reconciled = reconcileWorkspace(base, pages);

    if (!parsed || JSON.stringify(parsed) !== JSON.stringify(reconciled)) {
      await writeWorkspace(reconciled);
    }

    return reconciled;
  },

  async saveWorkspace(workspace: EditorWorkspaceDocument, pages: PageSummary[]) {
    await ensureWorkspaceReady(pages);

    const reconciled = reconcileWorkspace(workspace, pages);
    await writeWorkspace(reconciled);

    return reconciled;
  },
};
