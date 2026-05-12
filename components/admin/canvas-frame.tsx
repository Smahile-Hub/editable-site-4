"use client";

import { useEffect, useRef, useState } from "react";

import {
  getSectionDefinition,
  mergeSectionProps,
} from "@/lib/pages/section-registry";
import type {
  ButtonElement,
  CanvasPageSource,
  FreeElement,
  ImageElement,
  PageSectionInstance,
  RectangleElement,
  TextElement,
  VectorElement,
} from "@/lib/pages/types";
import { createElement, createVectorElement } from "@/lib/pages/source";
import { DEFAULT_FRAME_WIDTH, getFrameWidthForViewport } from "@/lib/editor/constants";
import type { EditorCanvasTool, FrameViewportPreset } from "@/lib/editor/types";
import { isDrawTool, drawToolToElementType } from "@/lib/editor/types";
import type { PageSummary } from "@/lib/pages/types";
import {
  patchViewportOverride,
  resolveElementBox,
  resolveElementFrame,
} from "@/lib/pages/element-responsive";
import { buildElementVisualStyle } from "@/lib/pages/element-visual";
import { buildKeyframes } from "@/lib/pages/animation-helpers";
import type { ElementInteraction } from "@/lib/pages/types";

// ─── Types ────────────────────────────────────────────────────────────────────

type ResizeHandle = "nw" | "n" | "ne" | "w" | "e" | "sw" | "s" | "se";

interface DrawState {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  points?: Array<{ x: number; y: number }>;
}

interface DragState {
  elementId: string;
  startClientX: number;
  startClientY: number;
  startElemX: number;
  startElemY: number;
}

interface ResizeState {
  elementId: string;
  handle: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
}

export interface CanvasFrameProps {
  source: CanvasPageSource;
  activeTool: EditorCanvasTool;
  selectedIds: string[];
  selectedSectionId: string | null;
  /** Current viewport preset — controls display width + mobile dimming */
  viewport?: FrameViewportPreset;
  zoom: number;
  pages: PageSummary[];
  onElementSelect: (elementId: string | null) => void;
  onElementToggleSelect?: (elementId: string) => void;
  onSectionSelect: (sectionId: string | null) => void;
  onElementChange: (elementId: string, updates: Partial<FreeElement>) => void;
  onElementCreate: (element: FreeElement) => void;
  onSectionChange?: (
    sectionId: string,
    updates: Record<string, unknown>,
    options?: { skipHistory?: boolean },
  ) => void;
  selectedSectionSubTarget?: { kind: string; index?: number } | null;
  onSectionSubTargetSelect?: (
    sectionId: string,
    target: { kind: string; index?: number } | null,
  ) => void;
  onSectionInteractionStart?: (sectionId: string) => void;
  onSectionInteractionCommit?: (sectionId: string) => void;
  /** Called on pointer-down when a drag is about to begin — use to snapshot pre-drag state */
  onElementDragStart?: (elementId: string) => void;
  /** Called on pointer-up after dragging — use to commit to undo history */
  onElementDragCommit?: (elementId: string) => void;
  /** Called on pointer-down when a resize is about to begin — use to snapshot pre-resize state */
  onElementResizeStart?: (elementId: string) => void;
  /** Called on pointer-up after resizing — use to commit to undo history */
  onElementResizeCommit?: (elementId: string) => void;
  onHeightChange: (height: number) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

function drawRect(draw: DrawState) {
  return {
    x: Math.min(draw.startX, draw.currentX),
    y: Math.min(draw.startY, draw.currentY),
    width: Math.abs(draw.currentX - draw.startX),
    height: Math.abs(draw.currentY - draw.startY),
  };
}

function normalizeVectorPoints(points: Array<{ x: number; y: number }>) {
  if (points.length < 2) {
    return {
      rect: { x: points[0]?.x ?? 0, y: points[0]?.y ?? 0, width: 120, height: 120 },
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.18 },
        { x: 0.78, y: 0.88 },
        { x: 0.18, y: 0.78 },
      ],
    };
  }

  const minX = Math.min(...points.map((p) => p.x));
  const minY = Math.min(...points.map((p) => p.y));
  const maxX = Math.max(...points.map((p) => p.x));
  const maxY = Math.max(...points.map((p) => p.y));
  const width = Math.max(8, maxX - minX);
  const height = Math.max(8, maxY - minY);

  return {
    rect: { x: minX, y: minY, width, height },
    points: points.map((p) => ({
      x: (p.x - minX) / width,
      y: (p.y - minY) / height,
    })),
  };
}

const HANDLE_POSITIONS: Record<
  ResizeHandle,
  { left: string; top: string; cursor: string }
> = {
  nw: { left: "0%",   top: "0%",   cursor: "nw-resize" },
  n:  { left: "50%",  top: "0%",   cursor: "n-resize"  },
  ne: { left: "100%", top: "0%",   cursor: "ne-resize" },
  w:  { left: "0%",   top: "50%",  cursor: "w-resize"  },
  e:  { left: "100%", top: "50%",  cursor: "e-resize"  },
  sw: { left: "0%",   top: "100%", cursor: "sw-resize" },
  s:  { left: "50%",  top: "100%", cursor: "s-resize"  },
  se: { left: "100%", top: "100%", cursor: "se-resize" },
};

function applyResize(
  state: ResizeState,
  clientX: number,
  clientY: number,
  zoom: number,
): { x: number; y: number; width: number; height: number } {
  const dx = (clientX - state.startClientX) / zoom;
  const dy = (clientY - state.startClientY) / zoom;
  const h = state.handle;

  let x = state.startX;
  let y = state.startY;
  let width = state.startWidth;
  let height = state.startHeight;

  if (h.includes("e")) width  = Math.max(10, state.startWidth  + dx);
  if (h.includes("s")) height = Math.max(10, state.startHeight + dy);
  if (h.includes("w")) {
    const newWidth = Math.max(10, state.startWidth - dx);
    x = state.startX + (state.startWidth - newWidth);
    width = newWidth;
  }
  if (h.includes("n")) {
    const newHeight = Math.max(10, state.startHeight - dy);
    y = state.startY + (state.startHeight - newHeight);
    height = newHeight;
  }

  return { x, y, width, height };
}

// ─── Element renderers ────────────────────────────────────────────────────────

function RectangleRenderer({ el }: { el: RectangleElement }) {
  const hasImageFill = Boolean(el.backgroundImageUrl?.trim());

  return (
    <div
      style={{
        width: "100%", height: "100%",
        background: el.fill,
        backgroundImage: hasImageFill ? `url("${el.backgroundImageUrl}")` : undefined,
        backgroundPosition: hasImageFill ? el.backgroundImagePosition ?? "center" : undefined,
        backgroundRepeat: hasImageFill ? "no-repeat" : undefined,
        backgroundSize: hasImageFill ? el.backgroundImageFit ?? "cover" : undefined,
        border: el.borderWidth > 0 ? `${el.borderWidth}px solid ${el.borderColor}` : "none",
        borderRadius: el.borderRadius,
        opacity: el.opacity * (el.fillOpacity ?? 1),
        boxSizing: "border-box",
      }}
    />
  );
}

function TextRenderer({ el }: { el: TextElement }) {
  const weightMap: Record<string, number> = {
    normal: 400, medium: 500, semibold: 600, bold: 700,
  };
  const weight = weightMap[el.fontWeight] ?? (Number(el.fontWeight) || 400);
  return (
    <div
      style={{
        width: "100%", height: "100%",
        fontSize: el.fontSize,
        fontFamily: el.fontFamily || "inherit",
        fontWeight: weight,
        fontStyle: el.fontStyle ?? "normal",
        letterSpacing: el.letterSpacing,
        textDecoration: el.textDecoration ?? "none",
        textTransform: el.textTransform ?? "none",
        color: el.color,
        textAlign: el.textAlign,
        lineHeight: el.lineHeight,
        opacity: el.opacity,
        overflow: "hidden",
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
      }}
    >
      {el.content}
    </div>
  );
}

function ImageRenderer({ el }: { el: ImageElement }) {
  if (!el.src) {
    return (
      <div
        style={{
          width: "100%", height: "100%",
          borderRadius: el.borderRadius,
          opacity: el.opacity,
          background: "#e2e8f0",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "#94a3b8", fontSize: 12, fontFamily: "sans-serif",
        }}
      >
        Image
      </div>
    );
  }
  return (
    <img
      alt={el.alt}
      src={el.src}
      style={{
        width: "100%", height: "100%",
        objectFit: el.objectFit,
        objectPosition: el.objectPosition ?? "center",
        borderRadius: el.borderRadius,
        opacity: el.opacity,
        display: "block",
      }}
    />
  );
}

function ButtonRenderer({ el }: { el: ButtonElement }) {
  const weightMap: Record<string, number> = {
    normal: 400, medium: 500, semibold: 600, bold: 700,
  };
  const weight = weightMap[el.fontWeight] ?? (Number(el.fontWeight) || 600);
  return (
    <div
      style={{
        width: "100%", height: "100%",
        background: el.fill,
        color: el.textColor,
        borderRadius: el.borderRadius,
        fontSize: el.fontSize,
        fontFamily: el.fontFamily || "sans-serif",
        fontWeight: weight,
        fontStyle: el.fontStyle ?? "normal",
        letterSpacing: el.letterSpacing,
        textDecoration: el.textDecoration ?? "none",
        opacity: el.opacity * (el.fillOpacity ?? 1),
        display: "flex", alignItems: "center", justifyContent: "center",
        border: el.borderWidth > 0 ? `${el.borderWidth}px solid ${el.borderColor}` : "none",
        boxSizing: "border-box",
        cursor: "default",
        userSelect: "none",
      }}
    >
      {el.label}
    </div>
  );
}

function buildMaskClipPath(
  elementFrame: { x: number; y: number; width: number; height: number },
  maskFrame?: { x: number; y: number; width: number; height: number },
) {
  if (!maskFrame) return undefined;

  const left = Math.max(elementFrame.x, maskFrame.x);
  const top = Math.max(elementFrame.y, maskFrame.y);
  const right = Math.min(elementFrame.x + elementFrame.width, maskFrame.x + maskFrame.width);
  const bottom = Math.min(elementFrame.y + elementFrame.height, maskFrame.y + maskFrame.height);
  if (right <= left || bottom <= top) return "inset(50%)";

  return `inset(${top - elementFrame.y}px ${elementFrame.x + elementFrame.width - right}px ${elementFrame.y + elementFrame.height - bottom}px ${left - elementFrame.x}px)`;
}

function VectorRenderer({ el }: { el: VectorElement }) {
  const d = el.points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x * 100} ${point.y * 100}`)
    .join(" ");
  const path = `${d}${el.closed ? " Z" : ""}`;

  return (
    <svg
      aria-hidden="true"
      preserveAspectRatio="none"
      style={{ display: "block", height: "100%", opacity: el.opacity, width: "100%" }}
      viewBox="0 0 100 100"
    >
      <path
        d={path}
        fill={el.fill}
        fillOpacity={el.fillOpacity ?? 1}
        stroke={el.borderWidth > 0 ? el.borderColor : "none"}
        strokeWidth={el.borderWidth}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function ElementRenderer({ el }: { el: FreeElement }) {
  switch (el.type) {
    case "rectangle": return <RectangleRenderer el={el} />;
    case "text":      return <TextRenderer el={el} />;
    case "image":     return <ImageRenderer el={el} />;
    case "button":    return <ButtonRenderer el={el} />;
    case "vector":    return <VectorRenderer el={el} />;
  }
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function SectionWrapper({
  section,
  isSelected,
  viewport,
  zoom,
  activeTool,
  onClick,
  onSelect,
  onSectionChange,
  selectedSectionSubTarget,
  onSectionSubTargetSelect,
  onSectionInteractionStart,
  onSectionInteractionCommit,
  children,
}: {
  section: PageSectionInstance;
  isSelected: boolean;
  viewport?: FrameViewportPreset;
  zoom: number;
  activeTool: EditorCanvasTool;
  onClick: (event: React.MouseEvent<HTMLDivElement>) => void;
  onSelect: () => void;
  onSectionChange?: (
    sectionId: string,
    updates: Record<string, unknown>,
    options?: { skipHistory?: boolean },
  ) => void;
  selectedSectionSubTarget?: { kind: string; index?: number } | null;
  onSectionSubTargetSelect?: (
    sectionId: string,
    target: { kind: string; index?: number } | null,
  ) => void;
  onSectionInteractionStart?: (sectionId: string) => void;
  onSectionInteractionCommit?: (sectionId: string) => void;
  children?: React.ReactNode;
}) {
  const definition = getSectionDefinition(section.type);
  const props = mergeSectionProps(definition.defaultProps, section.props);
  const label = definition.getLayerTitle(props);
  const clipChildren =
    section.type === "navbar" ? false : props.clipChildren !== false;
  if (props.visible === false) {
    return null;
  }

  return (
    <div
      className={cn(
        "relative transition-[outline]",
        clipChildren ? "overflow-hidden" : "overflow-visible",
        isSelected
          ? "outline outline-2 outline-[#4d8dff]"
          : "outline outline-0 outline-[#4d8dff]",
      )}
      data-section-id={section.id}
      data-section-label={label}
      data-section-type={section.type}
      onClick={onClick}
    >
      {definition.render(props, {
        viewport,
        editor: onSectionChange
          ? {
              enabled: true,
              isSelectTool: activeTool === "select",
              selected: isSelected,
              zoom,
              selectedSubTarget: selectedSectionSubTarget,
              onSelect,
              onSubTargetSelect: (target) =>
                onSectionSubTargetSelect?.(section.id, target),
              onPropsChange: (updates, options) =>
                onSectionChange(section.id, updates, options),
              onInteractionStart: () => onSectionInteractionStart?.(section.id),
              onInteractionCommit: () => onSectionInteractionCommit?.(section.id),
            }
          : undefined,
      })}
      {children}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CanvasFrame({
  source,
  activeTool,
  selectedIds,
  selectedSectionId,
  viewport = "desktop",
  zoom,
  onElementSelect,
  onElementToggleSelect,
  onSectionSelect,
  onElementChange,
  onElementCreate,
  onSectionChange,
  selectedSectionSubTarget,
  onSectionSubTargetSelect,
  onSectionInteractionStart,
  onSectionInteractionCommit,
  onElementDragStart,
  onElementDragCommit,
  onElementResizeStart,
  onElementResizeCommit,
  onHeightChange,
}: CanvasFrameProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const drawStateRef   = useRef<DrawState | null>(null);
  const dragStateRef   = useRef<DragState | null>(null);
  const resizeStateRef = useRef<ResizeState | null>(null);
  const sectionMetricsRef = useRef<Map<string, { top: number; height: number }>>(new Map());
  const [drawPreview, setDrawPreview] = useState<DrawState | null>(null);
  const renderWidth = getFrameWidthForViewport(viewport);

  // ── Interaction preview (dispatched from inspector's Preview button) ────────
  useEffect(() => {
    function handlePreview(e: Event) {
      const { elementId, interaction } = (e as CustomEvent<{ elementId: string; interaction: ElementInteraction }>).detail;
      if (!interaction.effect) return;
      const el = document.querySelector<HTMLElement>(`[data-element-id="${elementId}"]`);
      if (!el) return;
      const kf = buildKeyframes(interaction.effect, interaction.distance ?? 48, interaction.scale ?? 0.85);
      if (!kf.length) return;
      el.animate(kf, {
        duration: (interaction.duration ?? 0.5) * 1000,
        delay: (interaction.delay ?? 0) * 1000,
        easing: interaction.easing ?? "ease-out",
        fill: "forwards",
      });
    }
    window.addEventListener("cms-preview-interaction", handlePreview);
    return () => window.removeEventListener("cms-preview-interaction", handlePreview);
  }, []);

  // ── Inline text editing ──────────────────────────────────────────────────
  const [editingElementId, setEditingElementId] = useState<string | null>(null);
  const editingRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editingElementId && editingRef.current) {
      editingRef.current.focus();
      editingRef.current.setSelectionRange(
        editingRef.current.value.length,
        editingRef.current.value.length,
      );
    }
  }, [editingElementId]);

  // Close editing when tool changes
  useEffect(() => {
    if (activeTool === "select") return;
    const frame = window.requestAnimationFrame(() => setEditingElementId(null));
    return () => window.cancelAnimationFrame(frame);
  }, [activeTool]);

  // ── Height observer ──────────────────────────────────────────────────────
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      onHeightChange(Math.ceil(el.scrollHeight));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [onHeightChange]);

  // ── Coordinate helper ─────────────────────────────────────────────────────
  function toLocalCoords(clientX: number, clientY: number) {
    const rect = contentRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left) / zoom,
      y: (clientY - rect.top)  / zoom,
    };
  }

  // ── Section metrics ───────────────────────────────────────────────────────
  function updateSectionMetrics() {
    const container = contentRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const els = container.querySelectorAll<HTMLElement>("[data-section-id]");
    const metrics = new Map<string, { top: number; height: number }>();
    els.forEach((el) => {
      const id = el.dataset.sectionId;
      if (!id) return;
      const r = el.getBoundingClientRect();
      metrics.set(id, {
        top:    (r.top - containerRect.top) / zoom,
        height: r.height / zoom,
      });
    });
    sectionMetricsRef.current = metrics;
  }

  function findSectionAtPoint(_x: number, y: number): string | undefined {
    for (const [id, m] of sectionMetricsRef.current) {
      if (y >= m.top && y <= m.top + m.height) return id;
    }
    return undefined;
  }

  function scopeElementToSection(
    el: FreeElement,
    sectionId: string,
    containerWidth: number,
  ): FreeElement {
    const xPct = el.x / containerWidth;
    const widthPct = el.width / containerWidth;
    const baseElement = {
      ...el,
      sectionId,
      x: Math.round(xPct * DEFAULT_FRAME_WIDTH),
      width: Math.round(widthPct * DEFAULT_FRAME_WIDTH),
      xPct,
      widthPct,
    };

    if (viewport === "desktop") {
      return baseElement;
    }

    return {
      ...baseElement,
      responsive: {
        ...(baseElement.responsive ?? {}),
        [viewport]: {
          xPct,
          y: el.y,
          widthPct,
          height: el.height,
        },
      },
    };
  }

  // ── Draw tool ─────────────────────────────────────────────────────────────
  function handleCanvasPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDrawTool(activeTool)) return;
    e.stopPropagation();
    updateSectionMetrics();
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    drawStateRef.current = {
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      points: activeTool === "vector" ? [{ x, y }] : undefined,
    };
    setDrawPreview({ startX: x, startY: y, currentX: x, currentY: y });
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }

  function handleCanvasPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drawStateRef.current) return;
    const { x, y } = toLocalCoords(e.clientX, e.clientY);
    drawStateRef.current.currentX = x;
    drawStateRef.current.currentY = y;
    if (activeTool === "vector") {
      const last = drawStateRef.current.points?.at(-1);
      if (!last || Math.hypot(x - last.x, y - last.y) > 3) {
        drawStateRef.current.points = [...(drawStateRef.current.points ?? []), { x, y }];
      }
    }
    setDrawPreview({ ...drawStateRef.current });
  }

  function handleCanvasPointerUp() {
    if (!drawStateRef.current || !isDrawTool(activeTool)) return;
    const draw = drawStateRef.current;
    drawStateRef.current = null;
    setDrawPreview(null);

    const vectorShape = activeTool === "vector"
      ? normalizeVectorPoints(draw.points ?? [{ x: draw.startX, y: draw.startY }, { x: draw.currentX, y: draw.currentY }])
      : null;
    const rect = vectorShape?.rect ?? drawRect(draw);
    const minSize = 8;
    const containerWidth = renderWidth;

    if (rect.width < minSize && rect.height < minSize) {
      const defaultW = activeTool === "text" ? 200 : activeTool === "button" ? 140 : 160;
      const defaultH = activeTool === "text" ? 40  : activeTool === "button" ? 44  : 160;
      const sectionId  = findSectionAtPoint(draw.startX, draw.startY);
      const sectionTop = sectionId ? (sectionMetricsRef.current.get(sectionId)?.top ?? 0) : 0;
      const localX = draw.startX;
      const localY = draw.startY - sectionTop;
      const el = activeTool === "vector"
        ? createVectorElement(localX, localY, defaultW, defaultH)
        : createElement(drawToolToElementType(activeTool), localX, localY, defaultW, defaultH);
      const finalEl = sectionId
        ? scopeElementToSection(el, sectionId, containerWidth)
        : el;
      onElementCreate(finalEl);
      onElementSelect(finalEl.id);
    } else {
      const centerX    = rect.x + rect.width  / 2;
      const centerY    = rect.y + rect.height / 2;
      const sectionId  = findSectionAtPoint(centerX, centerY);
      const sectionTop = sectionId ? (sectionMetricsRef.current.get(sectionId)?.top ?? 0) : 0;
      const localX = rect.x;
      const localY = rect.y - sectionTop;
      const el = activeTool === "vector" && vectorShape
        ? createVectorElement(localX, localY, rect.width, rect.height, vectorShape.points)
        : createElement(drawToolToElementType(activeTool), localX, localY, rect.width, rect.height);
      const finalEl = sectionId
        ? scopeElementToSection(el, sectionId, containerWidth)
        : el;
      onElementCreate(finalEl);
      onElementSelect(finalEl.id);
    }
  }

  // ── Element drag ──────────────────────────────────────────────────────────
  function handleElementPointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    elementId: string,
  ) {
    if (activeTool !== "select") return;
    if (editingElementId === elementId) return; // let textarea handle events
    e.stopPropagation();
    if (e.shiftKey) {
      onElementToggleSelect?.(elementId);
      return;
    }
    onElementSelect(elementId);
    const el = source.elements.find((el) => el.id === elementId);
    if (!el) return;
    if (el.locked) return;
    updateSectionMetrics();
    onElementDragStart?.(elementId);
    const frame = resolveElementFrame(el, viewport, renderWidth);
    dragStateRef.current = {
      elementId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startElemX:   frame.x,
      startElemY:   frame.y,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }

  function handleElementPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx   = (e.clientX - drag.startClientX) / zoom;
    const dy   = (e.clientY - drag.startClientY) / zoom;
    const el   = source.elements.find((el) => el.id === drag.elementId);
    if (!el) return;
    const newX = Math.round(drag.startElemX + dx);
    const newY = Math.round(drag.startElemY + dy);
    let updates: Partial<FreeElement> = { x: newX, y: newY };
    if (el.sectionId) {
      updates = patchViewportOverride(el, viewport, {
        x: newX,
        y: newY,
        xPct: newX / renderWidth,
      });
    } else {
      updates = patchViewportOverride(el, viewport, {
        x: newX,
        y: newY,
      });
    }
    onElementChange(drag.elementId, updates);
  }

  function handleElementPointerUp() {
    const drag = dragStateRef.current;
    if (drag) {
      onElementDragCommit?.(drag.elementId);
      dragStateRef.current = null;
    }
  }

  // ── Resize ────────────────────────────────────────────────────────────────
  function handleResizePointerDown(
    e: React.PointerEvent<HTMLDivElement>,
    elementId: string,
    handle: ResizeHandle,
  ) {
    e.stopPropagation();
    const el = source.elements.find((el) => el.id === elementId);
    if (!el) return;
    if (el.locked) return;
    updateSectionMetrics();
    onElementResizeStart?.(elementId);
    const frame = resolveElementFrame(el, viewport, renderWidth);
    resizeStateRef.current = {
      elementId, handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: frame.x, startY: frame.y,
      startWidth: frame.width, startHeight: frame.height,
    };
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  }

  function handleResizePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const state = resizeStateRef.current;
    if (!state) return;
    const next    = applyResize(state, e.clientX, e.clientY, zoom);
    const el = source.elements.find((el) => el.id === state.elementId);
    if (!el) return;
    const newX = Math.round(next.x);
    const newY = Math.round(next.y);
    const newWidth = Math.round(next.width);
    const newHeight = Math.round(next.height);
    let updates: Partial<FreeElement> = {
      x: newX,
      y: newY,
      width: newWidth,
      height: newHeight,
    };
    if (el.sectionId) {
      updates = patchViewportOverride(el, viewport, {
        x: newX,
        y: newY,
        width: newWidth,
        height: newHeight,
        xPct: newX / renderWidth,
        widthPct: newWidth / renderWidth,
      });
    } else {
      updates = patchViewportOverride(el, viewport, {
        x: newX,
        y: newY,
        width: newWidth,
        height: newHeight,
      });
    }
    onElementChange(state.elementId, updates);
  }

  function handleResizePointerUp() {
    const state = resizeStateRef.current;
    if (state) {
      onElementResizeCommit?.(state.elementId);
      resizeStateRef.current = null;
    }
  }

  // ── Inline text commit ────────────────────────────────────────────────────
  function commitTextEdit(elementId: string, value: string) {
    onElementChange(elementId, { content: value } as Partial<FreeElement>);
    onElementDragCommit?.(elementId); // reuse commit to push history
    setEditingElementId(null);
  }

  // ── Element overlay renderer ──────────────────────────────────────────────
  function renderElementNode(el: FreeElement) {
    const isSelected = selectedIds.includes(el.id);
    const isSingleSelected = isSelected && selectedIds.length === 1;
    const isEditing  = editingElementId   === el.id;
    const isLocked = el.locked === true;
    const handleSize = Math.max(6, 9 / zoom);
    const box = resolveElementBox(
      el,
      viewport,
      renderWidth,
    );
    if (box.hidden) {
      return null;
    }

    const override = box.override;
    const elementFrame = resolveElementFrame(el, viewport, renderWidth);
    const maskTarget = el.maskElementId
      ? source.elements.find((candidate) =>
          candidate.id === el.maskElementId &&
          candidate.id !== el.id &&
          candidate.sectionId === el.sectionId)
      : undefined;
    const maskClipPath = buildMaskClipPath(
      elementFrame,
      maskTarget ? resolveElementFrame(maskTarget, viewport, renderWidth) : undefined,
    );
    const effectiveEl: FreeElement =
      el.type === "rectangle"
        ? {
            ...el,
            fill: override?.fill ?? el.fill,
            fillOpacity: override?.fillOpacity ?? el.fillOpacity,
            borderRadius: override?.borderRadius ?? el.borderRadius,
            borderWidth: override?.borderWidth ?? el.borderWidth,
            borderColor: override?.borderColor ?? el.borderColor,
            backgroundImageUrl: override?.backgroundImageUrl ?? el.backgroundImageUrl,
            backgroundImageFit: override?.backgroundImageFit ?? el.backgroundImageFit,
            backgroundImagePosition: override?.backgroundImagePosition ?? el.backgroundImagePosition,
            opacity: box.opacity,
          }
        : el.type === "text"
        ? {
            ...el,
            fontSize: override?.fontSize ?? el.fontSize,
            fontFamily: override?.fontFamily ?? el.fontFamily,
            fontWeight: override?.fontWeight ?? el.fontWeight,
            fontStyle: override?.fontStyle ?? el.fontStyle,
            letterSpacing: override?.letterSpacing ?? el.letterSpacing,
            textDecoration: override?.textDecoration ?? el.textDecoration,
            textTransform: override?.textTransform ?? el.textTransform,
            color: override?.color ?? el.color,
            textAlign: override?.textAlign ?? el.textAlign,
            lineHeight: override?.lineHeight ?? el.lineHeight,
            opacity: box.opacity,
          }
        : el.type === "image"
        ? {
            ...el,
            objectFit: override?.objectFit ?? el.objectFit,
            objectPosition: override?.objectPosition ?? el.objectPosition,
            borderRadius: override?.borderRadius ?? el.borderRadius,
            opacity: box.opacity,
          }
        : el.type === "vector"
        ? {
            ...el,
            fill: override?.fill ?? el.fill,
            fillOpacity: override?.fillOpacity ?? el.fillOpacity,
            borderWidth: override?.borderWidth ?? el.borderWidth,
            borderColor: override?.borderColor ?? el.borderColor,
            opacity: box.opacity,
          }
        : {
            ...el,
            fill: override?.fill ?? el.fill,
            fillOpacity: override?.fillOpacity ?? el.fillOpacity,
            textColor: override?.textColor ?? el.textColor,
            borderRadius: override?.borderRadius ?? el.borderRadius,
            fontSize: override?.fontSize ?? el.fontSize,
            fontWeight: override?.fontWeight ?? el.fontWeight,
            borderWidth: override?.borderWidth ?? el.borderWidth,
            borderColor: override?.borderColor ?? el.borderColor,
            fontFamily: override?.fontFamily ?? el.fontFamily,
            fontStyle: override?.fontStyle ?? el.fontStyle,
            letterSpacing: override?.letterSpacing ?? el.letterSpacing,
            textDecoration: override?.textDecoration ?? el.textDecoration,
            opacity: box.opacity,
          };

    return (
      <div
        key={el.id}
        data-is-element="true"
        data-element-id={el.id}
        style={{
          position: "absolute",
          left:   box.left,
          top:    box.top,
          width:  box.width,
          height: box.height,
          zIndex: el.zIndex + 10,
          outline: isSelected ? "2px solid #4d8dff" : "1px solid transparent",
          outlineOffset: 1,
          cursor: isEditing ? "text"
                : isLocked ? "default"
                : activeTool === "select" ? "move"
                : "default",
          userSelect: "none",
          opacity: box.opacity,
          clipPath: maskClipPath,
        }}
        onPointerDown={(e) => {
          if (isEditing) return;
          handleElementPointerDown(e, el.id);
        }}
        onPointerMove={handleElementPointerMove}
        onPointerUp={handleElementPointerUp}
        onClick={(e) => {
          e.stopPropagation();
          if (activeTool === "select" && !isEditing) {
            if (e.shiftKey) {
              onElementToggleSelect?.(el.id);
            } else {
              onElementSelect(el.id);
            }
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (el.type === "text" && activeTool === "select") {
            setEditingElementId(el.id);
          }
        }}
      >
        {/* ── Inline text editor ── */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            ...buildElementVisualStyle(el, override),
          }}
        >
          {isEditing && el.type === "text" ? (
            <textarea
              ref={editingRef}
              defaultValue={(el as TextElement).content}
              style={{
                position:   "absolute",
                inset:      0,
                width:      "100%",
                height:     "100%",
                resize:     "none",
                background: "transparent",
                border:     "none",
                outline:    "none",
                padding:    0,
                margin:     0,
                fontSize:   (effectiveEl as TextElement).fontSize,
                fontFamily: (effectiveEl as TextElement).fontFamily ?? "inherit",
                fontWeight: ({ normal: 400, medium: 500, semibold: 600, bold: 700 } as Record<string, number>)[(effectiveEl as TextElement).fontWeight] ?? (Number((effectiveEl as TextElement).fontWeight) || 400),
                fontStyle: (effectiveEl as TextElement).fontStyle ?? "normal",
                letterSpacing: (effectiveEl as TextElement).letterSpacing,
                textDecoration: (effectiveEl as TextElement).textDecoration ?? "none",
                textTransform: (effectiveEl as TextElement).textTransform ?? "none",
                color:      (effectiveEl as TextElement).color,
                textAlign:  (effectiveEl as TextElement).textAlign,
                lineHeight: String((effectiveEl as TextElement).lineHeight),
                overflow:   "hidden",
                whiteSpace: "pre-wrap",
                wordBreak:  "break-word",
                cursor:     "text",
                zIndex:     1,
              }}
              onBlur={(e) => commitTextEdit(el.id, e.currentTarget.value)}
              onKeyDown={(e) => {
                e.stopPropagation(); // prevent canvas shortcuts while typing
                if (e.key === "Escape") {
                  e.currentTarget.blur();
                }
              }}
            />
          ) : (
            <ElementRenderer el={effectiveEl} />
          )}
        </div>

        {/* ── Hover outline ── */}
        {!isSelected && activeTool === "select" && !isEditing && (
          <div
            className="element-hover-outline"
            style={{
              position: "absolute", inset: -1,
              border: "1px solid #4d8dff",
              borderRadius: "inherit",
              opacity: 0,
              pointerEvents: "none",
              transition: "opacity 0.1s",
            }}
          />
        )}

        {/* ── Resize handles ── */}
        {isSingleSelected && !isEditing && !isLocked &&
          (Object.entries(HANDLE_POSITIONS) as [ResizeHandle, typeof HANDLE_POSITIONS[ResizeHandle]][]).map(
            ([handle, pos]) => (
              <div
                key={handle}
                style={{
                  position:  "absolute",
                  left:      pos.left,
                  top:       pos.top,
                  width:     handleSize,
                  height:    handleSize,
                  background: "white",
                  border:    "2px solid #4d8dff",
                  borderRadius: 2,
                  transform: "translate(-50%, -50%)",
                  cursor:    pos.cursor,
                  zIndex:    1,
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleResizePointerDown(e, el.id, handle);
                }}
                onPointerMove={handleResizePointerMove}
                onPointerUp={handleResizePointerUp}
              />
            ),
          )}
      </div>
    );
  }

  // ── Group elements ────────────────────────────────────────────────────────
  const sectionedElements = new Map<string, FreeElement[]>();
  const pageElements: FreeElement[] = [];
  for (const el of source.elements) {
    if (el.sectionId) {
      const arr = sectionedElements.get(el.sectionId) ?? [];
      arr.push(el);
      sectionedElements.set(el.sectionId, arr);
    } else {
      pageElements.push(el);
    }
  }

  const drawToolActive = isDrawTool(activeTool);

  return (
    <div
      ref={contentRef}
      className="relative bg-white"
      style={{
        cursor: drawToolActive ? "crosshair" : activeTool === "hand" ? "grab" : "default",
      }}
      onPointerDown={drawToolActive ? handleCanvasPointerDown : undefined}
      onPointerMove={drawToolActive ? handleCanvasPointerMove : undefined}
      onPointerUp={drawToolActive   ? handleCanvasPointerUp   : undefined}
      onClick={
        !drawToolActive && activeTool === "select"
          ? (e) => {
              // Only fire if not clicking on any element or section child
              if ((e.target as HTMLElement).closest('[data-is-element]')) return;
              if ((e.target as HTMLElement).closest('[data-section-id]')) return;
              onElementSelect(null);
              onSectionSelect(null);
            }
          : undefined
      }
    >
      {/* ── Sections ── */}
      {source.sections.map((section) => (
        <SectionWrapper
          key={section.id}
          section={section}
          isSelected={selectedSectionId === section.id}
          viewport={viewport}
          zoom={zoom}
          activeTool={activeTool}
          onClick={(e) => {
            e.stopPropagation();
            if (drawToolActive) return;
            // If the click was on a canvas element overlay inside this section, ignore it.
            if ((e.target as HTMLElement).closest('[data-is-element]')) return;
            onSectionSelect(section.id);
            onElementSelect(null);
          }}
          onSelect={() => {
            onSectionSelect(section.id);
            onElementSelect(null);
          }}
          onSectionChange={onSectionChange}
          selectedSectionSubTarget={selectedSectionSubTarget}
          onSectionSubTargetSelect={onSectionSubTargetSelect}
          onSectionInteractionStart={onSectionInteractionStart}
          onSectionInteractionCommit={onSectionInteractionCommit}
        >
          {[...(sectionedElements.get(section.id) ?? [])]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((el) => renderElementNode(el))}
        </SectionWrapper>
      ))}

      {/* ── Page-level free elements ── */}
      {[...pageElements]
        .sort((a, b) => a.zIndex - b.zIndex)
        .map((el) => renderElementNode(el))}

      {/* ── Multi-select bounding box ── */}
      {selectedIds.length >= 2 && (() => {
        const frames = source.elements
          .filter((el) => selectedIds.includes(el.id))
          .map((el) => resolveElementFrame(el, viewport, renderWidth));
        if (frames.length < 2) return null;
        const minX = Math.min(...frames.map((f) => f.x));
        const minY = Math.min(...frames.map((f) => f.y));
        const maxX = Math.max(...frames.map((f) => f.x + f.width));
        const maxY = Math.max(...frames.map((f) => f.y + f.height));
        return (
          <div
            style={{
              position: "absolute",
              left: minX - 3,
              top: minY - 3,
              width: maxX - minX + 6,
              height: maxY - minY + 6,
              border: "1.5px dashed #4d8dff",
              borderRadius: 2,
              pointerEvents: "none",
              zIndex: 9999,
            }}
          />
        );
      })()}

      {/* ── Draw preview ── */}
      {drawPreview && (() => {
        const vectorPoints = drawPreview.points;
        const r = activeTool === "vector" && vectorPoints && vectorPoints.length > 1
          ? normalizeVectorPoints(vectorPoints).rect
          : drawRect(drawPreview);
        return (
          <div
            style={{
              position:  "absolute",
              left:      r.x,
              top:       r.y,
              width:     Math.max(r.width, 1),
              height:    Math.max(r.height, 1),
              border:    activeTool === "vector" ? "none" : "2px dashed #4d8dff",
              background: activeTool === "vector" ? "transparent" : "rgba(77,141,255,0.08)",
              borderRadius: 4,
              pointerEvents: "none",
              zIndex:    9999,
            }}
          >
            {activeTool === "vector" && vectorPoints && vectorPoints.length > 1 && (() => {
              const normalized = normalizeVectorPoints(vectorPoints);
              const d = normalized.points
                .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x * 100} ${point.y * 100}`)
                .join(" ");
              return (
                <svg preserveAspectRatio="none" style={{ height: "100%", width: "100%" }} viewBox="0 0 100 100">
                  <path d={d} fill="rgba(77,141,255,0.12)" stroke="#4d8dff" strokeDasharray="4 4" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                </svg>
              );
            })()}
          </div>
        );
      })()}

      {/* ── Empty state ── */}
      {source.sections.length === 0 && source.elements.length === 0 && (
        <div className="pointer-events-none flex min-h-[600px] items-center justify-center p-10">
          <div className="w-full max-w-md rounded-[28px] border border-dashed border-slate-200 bg-slate-50 px-8 py-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Empty page</p>
            <p className="mt-3 text-lg font-semibold tracking-tight text-slate-700">Draw a shape or add a section</p>
            <p className="mt-2 text-sm leading-7 text-slate-500">Pick a tool from the toolbar to start building.</p>
          </div>
        </div>
      )}
    </div>
  );
}
