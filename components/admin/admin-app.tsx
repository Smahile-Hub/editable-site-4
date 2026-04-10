"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import {
  DEFAULT_FRAME_HEIGHT,
  DEFAULT_FRAME_WIDTH,
  FRAME_HEADER_HEIGHT,
  MAX_EDITOR_ZOOM,
  MIN_EDITOR_ZOOM,
} from "@/lib/editor/constants";
import type {
  EditorCanvasTool,
  EditorFrameLayout,
  EditorLeftPanelTab,
  EditorWorkspaceDocument,
} from "@/lib/editor/types";
import { slugToPath } from "@/lib/pages/slug";
import type { PageDocument, PageSummary } from "@/lib/pages/types";

type AdminAppProps = {
  initialPages: PageSummary[];
  initialWorkspace: EditorWorkspaceDocument;
};

type Notice =
  | {
      kind: "error" | "success";
      message: string;
    }
  | null;

type ViewportSize = {
  width: number;
  height: number;
};

type InteractionState =
  | null
  | {
      type: "pan";
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startCameraX: number;
      startCameraY: number;
    }
  | {
      type: "drag-frame";
      frameId: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startFrameX: number;
      startFrameY: number;
      zoom: number;
    };

function pageToSummary(page: PageDocument): PageSummary {
  return {
    id: page.id,
    title: page.title,
    slug: page.slug,
    status: page.status,
    createdAt: page.createdAt,
    updatedAt: page.updatedAt,
  };
}

function sortPages(pages: PageSummary[]) {
  return [...pages].sort((left, right) => {
    if (left.slug === "home") {
      return -1;
    }

    if (right.slug === "home") {
      return 1;
    }

    return right.updatedAt.localeCompare(left.updatedAt);
  });
}

function upsertPage(pages: PageSummary[], page: PageSummary) {
  const nextPages = pages.filter((entry) => entry.id !== page.id);
  nextPages.push(page);
  return sortPages(nextPages);
}

function clampZoom(value: number) {
  return Math.min(MAX_EDITOR_ZOOM, Math.max(MIN_EDITOR_ZOOM, value));
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

async function readJson<T>(response: Response): Promise<T | null> {
  return response.json().catch(() => null);
}

function getHighestZIndex(workspace: EditorWorkspaceDocument) {
  return Object.values(workspace.frames).reduce(
    (highest, frame) => Math.max(highest, frame.zIndex),
    0,
  );
}

function bringFrameToFront(
  workspace: EditorWorkspaceDocument,
  frameId: string,
): EditorWorkspaceDocument {
  const frame = workspace.frames[frameId];

  if (!frame) {
    return workspace;
  }

  const highestZIndex = getHighestZIndex(workspace);

  if (frame.zIndex >= highestZIndex) {
    return workspace;
  }

  return {
    ...workspace,
    frames: {
      ...workspace.frames,
      [frameId]: {
        ...frame,
        zIndex: highestZIndex + 1,
      },
    },
  };
}

function createFrameAtViewport(
  workspace: EditorWorkspaceDocument,
  viewportSize: ViewportSize,
): EditorFrameLayout {
  const centerX = (viewportSize.width / 2 - workspace.camera.x) / workspace.camera.zoom;
  const centerY = (viewportSize.height / 2 - workspace.camera.y) / workspace.camera.zoom;

  return {
    x: centerX - DEFAULT_FRAME_WIDTH / 2 + 80,
    y: centerY - DEFAULT_FRAME_HEIGHT / 2 + 80,
    width: DEFAULT_FRAME_WIDTH,
    height: DEFAULT_FRAME_HEIGHT,
    zIndex: getHighestZIndex(workspace) + 1,
    viewport: "desktop",
  };
}

function removeFrameFromWorkspace(
  workspace: EditorWorkspaceDocument,
  pageId: string,
): EditorWorkspaceDocument {
  const nextFrames = { ...workspace.frames };
  delete nextFrames[pageId];

  return {
    ...workspace,
    frames: nextFrames,
    pageOrder: workspace.pageOrder.filter((entry) => entry !== pageId),
  };
}

function shouldMountFrame(
  frame: EditorFrameLayout,
  camera: EditorWorkspaceDocument["camera"],
  viewportSize: ViewportSize,
) {
  if (camera.zoom < 0.12) {
    return false;
  }

  const margin = 260;
  const left = camera.x + frame.x * camera.zoom;
  const top = camera.y + frame.y * camera.zoom;
  const width = frame.width * camera.zoom;
  const height = (frame.height + FRAME_HEADER_HEIGHT) * camera.zoom;

  return (
    left + width >= -margin &&
    top + height >= -margin &&
    left <= viewportSize.width + margin &&
    top <= viewportSize.height + margin
  );
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName;

  return (
    target.isContentEditable ||
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT"
  );
}

function createCanvasBackground(camera: EditorWorkspaceDocument["camera"]) {
  const baseGrid = 24 * camera.zoom;
  const majorGrid = 120 * camera.zoom;
  const offsetX = ((camera.x % majorGrid) + majorGrid) % majorGrid;
  const offsetY = ((camera.y % majorGrid) + majorGrid) % majorGrid;
  const minorOffsetX = ((camera.x % baseGrid) + baseGrid) % baseGrid;
  const minorOffsetY = ((camera.y % baseGrid) + baseGrid) % baseGrid;

  return {
    backgroundColor: "#f5f5f2",
    backgroundImage: `
      linear-gradient(rgba(15, 23, 42, 0.045) 1px, transparent 1px),
      linear-gradient(90deg, rgba(15, 23, 42, 0.045) 1px, transparent 1px),
      linear-gradient(rgba(15, 23, 42, 0.09) 1px, transparent 1px),
      linear-gradient(90deg, rgba(15, 23, 42, 0.09) 1px, transparent 1px)
    `,
    backgroundPosition: `
      ${minorOffsetX}px ${minorOffsetY}px,
      ${minorOffsetX}px ${minorOffsetY}px,
      ${offsetX}px ${offsetY}px,
      ${offsetX}px ${offsetY}px
    `,
    backgroundSize: `
      ${baseGrid}px ${baseGrid}px,
      ${baseGrid}px ${baseGrid}px,
      ${majorGrid}px ${majorGrid}px,
      ${majorGrid}px ${majorGrid}px
    `,
  };
}

function PagesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 4h10.5A1.75 1.75 0 0 1 19 5.75v12.5A1.75 1.75 0 0 1 17.25 20H6.75A1.75 1.75 0 0 1 5 18.25V5.75A1.75 1.75 0 0 1 6.75 4Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 8.5h8M8 12h8M8 15.5h5" />
    </svg>
  );
}

function LayersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m12 4 7 4-7 4-7-4 7-4Zm7 8-7 4-7-4m14 4-7 4-7-4" />
    </svg>
  );
}

function AssetsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 5.75A1.75 1.75 0 0 1 5.75 4h12.5A1.75 1.75 0 0 1 20 5.75v12.5A1.75 1.75 0 0 1 18.25 20H5.75A1.75 1.75 0 0 1 4 18.25V5.75Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="m7.5 15.5 2.5-2.75 2.5 2 3.5-4.25 2.5 4.5M8 9a1.25 1.25 0 1 0 0-2.5A1.25 1.25 0 0 0 8 9Z" />
    </svg>
  );
}

function CursorIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="m5 3 12 8-5 1.5L14 21l-3.5-2-2-6-3.5 1L5 3Z" />
    </svg>
  );
}

function HandIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 11V5.75a1.75 1.75 0 1 1 3.5 0V9M13 9V4.75a1.75 1.75 0 1 1 3.5 0V11m-10.5.5V8.75a1.75 1.75 0 1 1 3.5 0V15m-1.8 5H14a4 4 0 0 0 3.77-2.66l1.15-3.19A3 3 0 0 0 16.1 10H15" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ExternalIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 5h6v6M10 14 19 5M19 13v5.25A1.75 1.75 0 0 1 17.25 20H5.75A1.75 1.75 0 0 1 4 18.25V6.75A1.75 1.75 0 0 1 5.75 5H11" />
    </svg>
  );
}

function TrashIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 6.75h15M9.75 3.75h4.5m-7.5 3 1 11.25A1.75 1.75 0 0 0 9.49 20h5.02a1.75 1.75 0 0 0 1.74-1.5l1-11.25" />
    </svg>
  );
}

function LogoutIcon({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 8.25 19.5 12l-3.75 3.75M10.5 12h9M10 4H6.75A1.75 1.75 0 0 0 5 5.75v12.5A1.75 1.75 0 0 0 6.75 20H10" />
    </svg>
  );
}

export function AdminApp({
  initialPages,
  initialWorkspace,
}: AdminAppProps) {
  const router = useRouter();
  const viewportRef = useRef<HTMLDivElement>(null);
  const interactionRef = useRef<InteractionState>(null);
  const skipInitialWorkspaceSyncRef = useRef(true);
  const [pages, setPages] = useState<PageSummary[]>(sortPages(initialPages));
  const [workspace, setWorkspace] = useState<EditorWorkspaceDocument>(initialWorkspace);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(
    initialWorkspace.pageOrder[0] ?? initialPages[0]?.id ?? null,
  );
  const [leftPanelTab, setLeftPanelTab] = useState<EditorLeftPanelTab>("pages");
  const [activeTool, setActiveTool] = useState<EditorCanvasTool>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [slugDraft, setSlugDraft] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [workspaceSyncState, setWorkspaceSyncState] = useState<
    "saved" | "saving" | "error"
  >("saved");
  const [notice, setNotice] = useState<Notice>(null);
  const [viewportSize, setViewportSize] = useState<ViewportSize>({
    width: 1600,
    height: 900,
  });

  const effectiveTool = spacePanning ? "hand" : activeTool;

  const pagesById = useMemo(
    () => new Map(pages.map((page) => [page.id, page])),
    [pages],
  );
  const selectedPage = selectedPageId ? pagesById.get(selectedPageId) ?? null : null;

  const frameIds = useMemo(() => {
    return [...workspace.pageOrder]
      .filter((pageId) => pagesById.has(pageId) && workspace.frames[pageId])
      .sort(
        (left, right) =>
          workspace.frames[left].zIndex - workspace.frames[right].zIndex,
      );
  }, [pagesById, workspace.frames, workspace.pageOrder]);

  useEffect(() => {
    if (!selectedPage) {
      setTitleDraft("");
      setSlugDraft("");
      return;
    }

    setTitleDraft(selectedPage.title);
    setSlugDraft(selectedPage.slug);
  }, [selectedPage]);

  useEffect(() => {
    const element = viewportRef.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;

      if (!rect) {
        return;
      }

      setViewportSize({
        width: rect.width,
        height: rect.height,
      });
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.code === "Space" && !isTypingTarget(event.target)) {
        event.preventDefault();
        setSpacePanning(true);
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") {
        setSpacePanning(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) {
        return;
      }

      const payload = event.data as
        | {
            type?: string;
            pageId?: string;
            height?: number;
          }
        | undefined;

      if (
        payload?.type !== "cms-frame-height" ||
        typeof payload.pageId !== "string" ||
        typeof payload.height !== "number" ||
        !Number.isFinite(payload.height)
      ) {
        return;
      }

      const pageId = payload.pageId;
      const reportedHeight = payload.height;

      setWorkspace((current) => {
        const frame = current.frames[pageId];

        if (!frame) {
          return current;
        }

        const nextHeight = Math.max(
          DEFAULT_FRAME_HEIGHT,
          Math.ceil(reportedHeight),
        );

        if (Math.abs(frame.height - nextHeight) < 2) {
          return current;
        }

        return {
          ...current,
          frames: {
            ...current.frames,
            [pageId]: {
              ...frame,
              height: nextHeight,
            },
          },
        };
      });
    }

    window.addEventListener("message", handleMessage);

    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (skipInitialWorkspaceSyncRef.current) {
      skipInitialWorkspaceSyncRef.current = false;
      return;
    }

    const timeout = window.setTimeout(async () => {
      setWorkspaceSyncState("saving");

      try {
        const response = await fetch("/api/admin/editor/workspace", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify({ workspace }),
        });

        if (!response.ok) {
          throw new Error("Could not save the editor workspace.");
        }

        setWorkspaceSyncState("saved");
      } catch {
        setWorkspaceSyncState("error");
      }
    }, 320);

    return () => window.clearTimeout(timeout);
  }, [workspace]);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setNotice((current) => (current === notice ? null : current));
    }, 3600);

    return () => window.clearTimeout(timeout);
  }, [notice]);

  function updatePageFromDocument(page: PageDocument) {
    const summary = pageToSummary(page);

    setPages((current) => upsertPage(current, summary));

    if (selectedPageId === page.id) {
      setTitleDraft(page.title);
      setSlugDraft(page.slug);
    }
  }

  function selectFrame(pageId: string) {
    setSelectedPageId(pageId);
    setWorkspace((current) => bringFrameToFront(current, pageId));
  }

  function beginPan(event: React.PointerEvent<HTMLDivElement>) {
    interactionRef.current = {
      type: "pan",
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startCameraX: workspace.camera.x,
      startCameraY: workspace.camera.y,
    };

    viewportRef.current?.setPointerCapture(event.pointerId);
  }

  function beginFrameDrag(
    event: React.PointerEvent<HTMLDivElement>,
    pageId: string,
  ) {
    if (effectiveTool === "hand") {
      beginPan(event);
      return;
    }

    const frame = workspace.frames[pageId];

    if (!frame) {
      return;
    }

    setSelectedPageId(pageId);
    setWorkspace((current) => bringFrameToFront(current, pageId));
    interactionRef.current = {
      type: "drag-frame",
      frameId: pageId,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startFrameX: frame.x,
      startFrameY: frame.y,
      zoom: workspace.camera.zoom,
    };

    viewportRef.current?.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const interaction = interactionRef.current;

    if (!interaction || interaction.pointerId !== event.pointerId) {
      return;
    }

    if (interaction.type === "pan") {
      const deltaX = event.clientX - interaction.startClientX;
      const deltaY = event.clientY - interaction.startClientY;

      setWorkspace((current) => ({
        ...current,
        camera: {
          ...current.camera,
          x: interaction.startCameraX + deltaX,
          y: interaction.startCameraY + deltaY,
        },
      }));
      return;
    }

    const deltaX = (event.clientX - interaction.startClientX) / interaction.zoom;
    const deltaY = (event.clientY - interaction.startClientY) / interaction.zoom;

    setWorkspace((current) => ({
      ...current,
      frames: {
        ...current.frames,
        [interaction.frameId]: {
          ...current.frames[interaction.frameId],
          x: interaction.startFrameX + deltaX,
          y: interaction.startFrameY + deltaY,
        },
      },
    }));
  }

  function clearInteraction(event: React.PointerEvent<HTMLDivElement>) {
    if (
      interactionRef.current &&
      viewportRef.current?.hasPointerCapture(event.pointerId)
    ) {
      viewportRef.current.releasePointerCapture(event.pointerId);
    }

    interactionRef.current = null;
  }

  function handleCanvasPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }

    setSelectedPageId(null);

    if (effectiveTool === "hand") {
      beginPan(event);
    }
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();

    const bounds = event.currentTarget.getBoundingClientRect();
    const pointerX = event.clientX - bounds.left;
    const pointerY = event.clientY - bounds.top;

    setWorkspace((current) => {
      const nextZoom = clampZoom(
        current.camera.zoom * Math.exp(-event.deltaY * 0.0015),
      );
      const worldX = (pointerX - current.camera.x) / current.camera.zoom;
      const worldY = (pointerY - current.camera.y) / current.camera.zoom;

      return {
        ...current,
        camera: {
          x: pointerX - worldX * nextZoom,
          y: pointerY - worldY * nextZoom,
          zoom: nextZoom,
        },
      };
    });
  }

  async function createPage() {
    setIsBusy(true);
    setNotice(null);

    try {
      const response = await fetch("/api/admin/pages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({}),
      });
      const payload = await readJson<{ page?: PageDocument; error?: string }>(response);

      if (!response.ok || !payload?.page) {
        throw new Error(payload?.error ?? "Could not create a page.");
      }

      const summary = pageToSummary(payload.page);

      setPages((current) => upsertPage(current, summary));
      setSelectedPageId(summary.id);
      setWorkspace((current) => ({
        ...current,
        frames: {
          ...current.frames,
          [summary.id]: createFrameAtViewport(current, viewportSize),
        },
        pageOrder: [...current.pageOrder, summary.id],
      }));
      setNotice({
        kind: "success",
        message: "New page created and placed on the canvas.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Could not create a page.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function savePageDetails() {
    if (!selectedPage) {
      return;
    }

    setIsBusy(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/admin/pages/${selectedPage.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          title: titleDraft,
          slug: slugDraft,
        }),
      });
      const payload = await readJson<{ page?: PageDocument; error?: string }>(response);

      if (!response.ok || !payload?.page) {
        throw new Error(payload?.error ?? "Could not save page details.");
      }

      updatePageFromDocument(payload.page);
      setNotice({
        kind: "success",
        message: "Page details saved.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not save page details.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function changePageStatus(targetStatus: "published" | "draft") {
    if (!selectedPage) {
      return;
    }

    setIsBusy(true);
    setNotice(null);

    try {
      const response = await fetch(
        `/api/admin/pages/${selectedPage.id}/${targetStatus === "published" ? "publish" : "unpublish"}`,
        {
          method: "POST",
          credentials: "same-origin",
        },
      );
      const payload = await readJson<{ page?: PageDocument; error?: string }>(response);

      if (!response.ok || !payload?.page) {
        throw new Error(
          payload?.error ??
            `Could not ${targetStatus === "published" ? "publish" : "move"} the page.`,
        );
      }

      updatePageFromDocument(payload.page);
      setNotice({
        kind: "success",
        message:
          targetStatus === "published"
            ? "Page is now live."
            : "Page moved back to draft.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Could not change page status.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function deletePage() {
    if (!selectedPage) {
      return;
    }

    const shouldDelete = window.confirm(
      `Delete "${selectedPage.title}" from the site and canvas?`,
    );

    if (!shouldDelete) {
      return;
    }

    setIsBusy(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/admin/pages/${selectedPage.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const payload = await readJson<{ success?: boolean; error?: string }>(response);

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error ?? "Could not delete the page.");
      }

      const remainingPages = pages.filter((page) => page.id !== selectedPage.id);

      setPages(remainingPages);
      setWorkspace((current) => removeFrameFromWorkspace(current, selectedPage.id));
      setSelectedPageId(remainingPages[0]?.id ?? null);
      setNotice({
        kind: "success",
        message: "Page deleted.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not delete the page.",
      });
    } finally {
      setIsBusy(false);
    }
  }

  async function logout() {
    setIsBusy(true);

    try {
      await fetch("/api/admin/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  }

  const activePath = slugToPath(slugDraft || selectedPage?.slug || "home");
  const pageDetailsDirty =
    !!selectedPage &&
    (titleDraft.trim() !== selectedPage.title || slugDraft.trim() !== selectedPage.slug);

  const canvasBackground = createCanvasBackground(workspace.camera);

  return (
    <div className="relative h-screen overflow-hidden bg-[#202124] text-slate-100">
      <div className="grid h-full grid-cols-[72px_320px_minmax(0,1fr)_340px]">
        <aside className="flex h-full flex-col items-center border-r border-white/8 bg-[#242526] py-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/5 text-white">
            <PagesIcon className="h-6 w-6" />
          </div>

          <div className="mt-8 flex flex-col gap-3">
            {[
              { id: "pages", label: "Pages", icon: PagesIcon },
              { id: "layers", label: "Layers", icon: LayersIcon },
              { id: "assets", label: "Assets", icon: AssetsIcon },
            ].map((entry) => {
              const Icon = entry.icon;
              const active = leftPanelTab === entry.id;

              return (
                <button
                  key={entry.id}
                  className={cn(
                    "flex w-14 flex-col items-center gap-1 rounded-2xl px-2 py-3 text-[11px] font-medium transition",
                    active
                      ? "bg-[#4b6cb7] text-white shadow-[0_18px_50px_rgba(32,87,172,0.35)]"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200",
                  )}
                  onClick={() => setLeftPanelTab(entry.id as EditorLeftPanelTab)}
                  type="button"
                >
                  <Icon className="h-5 w-5" />
                  <span>{entry.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-auto flex flex-col items-center gap-3">
            <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-slate-300">
              {(workspace.camera.zoom * 100).toFixed(0)}%
            </div>
            <button
              className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              disabled={isBusy}
              onClick={() => void logout()}
              type="button"
            >
              <LogoutIcon className="h-5 w-5" />
            </button>
          </div>
        </aside>

        <aside className="flex h-full flex-col border-r border-white/8 bg-[#2a2b2d]">
          <div className="border-b border-white/8 px-5 pb-4 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xl font-semibold tracking-tight text-white">
                  Site canvas
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Real pages arranged in one shared workspace.
                </p>
              </div>
              <button
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/20 hover:bg-white/8 disabled:opacity-50"
                disabled={isBusy}
                onClick={() => void createPage()}
                type="button"
              >
                <PlusIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {leftPanelTab === "pages" ? (
              <div className="space-y-3">
                {sortPages(pages).map((page) => {
                  const selected = page.id === selectedPageId;

                  return (
                    <button
                      key={page.id}
                      className={cn(
                        "w-full rounded-2xl border px-4 py-3 text-left transition",
                        selected
                          ? "border-[#6ea2ff]/60 bg-[#2f4c7a]/45 text-white"
                          : "border-white/8 bg-white/3 text-slate-200 hover:border-white/16 hover:bg-white/6",
                      )}
                      onClick={() => selectFrame(page.id)}
                      type="button"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate text-sm font-medium">{page.title}</span>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                            page.status === "published"
                              ? "bg-emerald-500/18 text-emerald-100"
                              : "bg-slate-700 text-slate-200",
                          )}
                        >
                          {page.status}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-400">
                        {slugToPath(page.slug)}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : null}

            {leftPanelTab === "layers" ? (
              <div className="rounded-3xl border border-white/8 bg-white/4 p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  Layers
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  Step one keeps the canvas focused on page frames and page
                  metadata. Section layers and deep structure land next.
                </p>
                {selectedPage ? (
                  <div className="mt-5 rounded-2xl border border-white/8 bg-black/15 px-4 py-3 text-sm text-slate-200">
                    Active frame: {selectedPage.title}
                  </div>
                ) : null}
              </div>
            ) : null}

            {leftPanelTab === "assets" ? (
              <div className="rounded-3xl border border-white/8 bg-white/4 p-5">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  Assets
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  Assets, uploads, and plugin-powered media panels are reserved
                  for the next stage of the editor.
                </p>
              </div>
            ) : null}
          </div>
        </aside>

        <main className="relative min-w-0 bg-[#f1f1ee]">
          <div className="pointer-events-none absolute left-6 top-6 z-20 flex items-center gap-3">
            <div className="pointer-events-auto rounded-2xl border border-black/8 bg-white/78 px-4 py-3 shadow-[0_24px_70px_rgba(15,23,42,0.12)] backdrop-blur">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                Workspace
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {workspaceSyncState === "saving"
                  ? "Saving layout..."
                  : workspaceSyncState === "error"
                    ? "Layout save failed"
                    : "Layout saved"}
              </p>
            </div>
            <div className="pointer-events-auto rounded-2xl border border-black/8 bg-white/78 px-4 py-3 shadow-[0_24px_70px_rgba(15,23,42,0.12)] backdrop-blur">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                Camera
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {(workspace.camera.zoom * 100).toFixed(0)}% zoom
              </p>
            </div>
          </div>

          <div
            ref={viewportRef}
            className={cn(
              "relative h-full overflow-hidden",
              effectiveTool === "hand" ? "cursor-grab" : "cursor-default",
            )}
            onPointerCancel={clearInteraction}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={clearInteraction}
            onWheel={handleWheel}
            style={canvasBackground}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{
                transform: `translate(${workspace.camera.x}px, ${workspace.camera.y}px) scale(${workspace.camera.zoom})`,
                width: 1,
                height: 1,
              }}
            >
              {frameIds.map((pageId) => {
                const page = pagesById.get(pageId);
                const frame = workspace.frames[pageId];

                if (!page || !frame) {
                  return null;
                }

                const mounted = shouldMountFrame(frame, workspace.camera, viewportSize);
                const selected = selectedPageId === page.id;

                return (
                  <div
                    key={page.id}
                    className="absolute"
                    style={{
                      left: frame.x,
                      top: frame.y,
                      width: frame.width,
                      zIndex: frame.zIndex,
                    }}
                  >
                    <div
                      className={cn(
                        "overflow-hidden rounded-[18px] border bg-[#f7f7f5] shadow-[0_36px_110px_rgba(15,23,42,0.22)] transition",
                        selected
                          ? "border-[#4d8dff] ring-2 ring-[#4d8dff]/30"
                          : "border-black/10",
                      )}
                      onClick={() => selectFrame(page.id)}
                    >
                      <div
                        className={cn(
                          "flex h-14 items-center justify-between border-b px-4",
                          selected
                            ? "border-[#4d8dff]/35 bg-[#e9f2ff]"
                            : "border-black/8 bg-white/80",
                        )}
                        onPointerDown={(event) => beginFrameDrag(event, page.id)}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {page.title}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {slugToPath(page.slug)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                              page.status === "published"
                                ? "bg-emerald-500/14 text-emerald-800"
                                : "bg-slate-200 text-slate-700",
                            )}
                          >
                            {page.status}
                          </span>
                          <a
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-900"
                            data-frame-action="true"
                            href={`/admin/frame/${page.id}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            <ExternalIcon className="h-4 w-4" />
                          </a>
                        </div>
                      </div>

                      <div className="relative bg-white" style={{ height: frame.height }}>
                        {mounted ? (
                          <iframe
                            className="pointer-events-none block h-full w-full border-0 bg-white"
                            src={`/admin/frame/${page.id}`}
                            title={`${page.title} frame`}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-[linear-gradient(180deg,#fafaf8,#f0efe9)] px-10 text-center">
                            <div>
                              <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
                                Offscreen preview paused
                              </p>
                              <p className="mt-3 text-sm text-slate-700">
                                Zoom in or bring this frame closer to mount the live page runtime.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-7 z-20 flex justify-center">
            <div className="pointer-events-auto inline-flex items-center gap-2 rounded-[22px] border border-black/10 bg-[#2b2d2f]/92 px-3 py-3 text-white shadow-[0_24px_70px_rgba(15,23,42,0.35)] backdrop-blur">
              <button
                className={cn(
                  "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm transition",
                  activeTool === "select"
                    ? "bg-[#1682ff] text-white"
                    : "text-slate-300 hover:bg-white/8",
                )}
                onClick={() => setActiveTool("select")}
                type="button"
              >
                <CursorIcon className="h-4 w-4" />
                Select
              </button>
              <button
                className={cn(
                  "inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm transition",
                  activeTool === "hand"
                    ? "bg-[#1682ff] text-white"
                    : "text-slate-300 hover:bg-white/8",
                )}
                onClick={() => setActiveTool("hand")}
                type="button"
              >
                <HandIcon className="h-4 w-4" />
                Hand
              </button>
              <div className="mx-1 h-8 w-px bg-white/10" />
              {["Grid", "Insert", "Plugins"].map((label) => (
                <button
                  key={label}
                  className="rounded-2xl px-4 py-2 text-sm text-slate-500"
                  disabled
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </main>

        <aside className="flex h-full flex-col border-l border-white/8 bg-[#2a2b2d]">
          <div className="border-b border-white/8 px-5 pb-4 pt-5">
            <p className="text-xl font-semibold tracking-tight text-white">Inspector</p>
            <p className="mt-1 text-sm text-slate-400">
              Page-level details and live route state.
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {selectedPage ? (
              <div className="space-y-5">
                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                        Selected page
                      </p>
                      <p className="mt-2 text-lg font-semibold text-white">
                        {selectedPage.title}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em]",
                        selectedPage.status === "published"
                          ? "bg-emerald-500/16 text-emerald-100"
                          : "bg-slate-700 text-slate-200",
                      )}
                    >
                      {selectedPage.status}
                    </span>
                  </div>

                  <div className="mt-4 space-y-4">
                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">
                        Title
                      </span>
                      <input
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(event) => setTitleDraft(event.target.value)}
                        value={titleDraft}
                      />
                    </label>

                    <label className="block">
                      <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-500">
                        Slug
                      </span>
                      <input
                        className="w-full rounded-2xl border border-white/10 bg-[#181a1d] px-4 py-3 text-sm text-white outline-none transition focus:border-[#68a1ff]"
                        onChange={(event) => setSlugDraft(event.target.value)}
                        value={slugDraft}
                      />
                    </label>

                    <div className="rounded-2xl border border-white/8 bg-black/15 px-4 py-3 text-sm text-slate-300">
                      Public path: {activePath}
                    </div>

                    <div className="flex gap-2">
                      <button
                        className="flex-1 rounded-2xl bg-[#1682ff] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#1074e8] disabled:opacity-50"
                        disabled={!pageDetailsDirty || isBusy}
                        onClick={() => void savePageDetails()}
                        type="button"
                      >
                        Save details
                      </button>
                      <a
                        className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-200 transition hover:border-white/20 hover:bg-white/8"
                        href={`/admin/frame/${selectedPage.id}`}
                        rel="noreferrer"
                        target="_blank"
                      >
                        <ExternalIcon className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                    Publishing
                  </p>
                  <div className="mt-4 flex gap-2">
                    {selectedPage.status === "published" ? (
                      <button
                        className="flex-1 rounded-2xl border border-amber-400/20 bg-amber-500/12 px-4 py-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/18 disabled:opacity-50"
                        disabled={isBusy}
                        onClick={() => void changePageStatus("draft")}
                        type="button"
                      >
                        Move to draft
                      </button>
                    ) : (
                      <button
                        className="flex-1 rounded-2xl border border-emerald-400/20 bg-emerald-500/12 px-4 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/18 disabled:opacity-50"
                        disabled={isBusy}
                        onClick={() => void changePageStatus("published")}
                        type="button"
                      >
                        Publish live
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                    Metadata
                  </p>
                  <div className="mt-4 space-y-2 text-sm text-slate-300">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Created</span>
                      <span>{formatDate(selectedPage.createdAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Updated</span>
                      <span>{formatDate(selectedPage.updatedAt)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500">Viewport</span>
                      <span className="uppercase tracking-[0.18em] text-slate-200">
                        Desktop
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-rose-400/20 bg-rose-500/8 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-rose-200/80">
                    Danger zone
                  </p>
                  <button
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-rose-100 transition hover:bg-rose-500/10"
                    disabled={isBusy}
                    onClick={() => void deletePage()}
                    type="button"
                  >
                    <TrashIcon className="h-4 w-4" />
                    Delete page
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-white/8 bg-white/4 p-6">
                <p className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  No selection
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  Pick a frame on the canvas or a page in the left panel to edit
                  page details and publishing state.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {notice ? (
        <div className="pointer-events-none fixed right-6 top-6 z-50">
          <div
            className={cn(
              "max-w-sm rounded-2xl border px-4 py-3 text-sm shadow-2xl backdrop-blur",
              notice.kind === "success"
                ? "border-emerald-400/25 bg-emerald-500/12 text-emerald-100"
                : "border-rose-400/25 bg-rose-500/12 text-rose-100",
            )}
          >
            {notice.message}
          </div>
        </div>
      ) : null}
    </div>
  );
}
