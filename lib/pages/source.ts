import { getSectionDefinition } from "./section-registry";
import type {
  ButtonElement,
  CanvasPageSource,
  FreeElement,
  FreeElementType,
  ImageElement,
  PageSectionInstance,
  RectangleElement,
  SectionTypeId,
  TextElement,
} from "./types";

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `el-${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
}

export function createEmptyPageSource(): CanvasPageSource {
  return { version: 3, sections: [], elements: [] };
}

export function createSectionInstance(
  type: SectionTypeId,
  props: Record<string, unknown> = {},
): PageSectionInstance {
  const definition = getSectionDefinition(type);
  return {
    id: createId(),
    type,
    props: { ...definition.defaultProps, ...props },
  };
}

// ─── Free element factories ───────────────────────────────────────────────────

function baseElement(
  type: FreeElementType,
  x: number,
  y: number,
  width: number,
  height: number,
): Omit<FreeElement, "type"> & { type: FreeElementType } {
  return {
    id: createId(),
    type,
    name: type.charAt(0).toUpperCase() + type.slice(1),
    x,
    y,
    width,
    height,
    zIndex: 1,
    opacity: 1,
    interactions: [],
  };
}

export function createRectangleElement(
  x: number,
  y: number,
  width: number,
  height: number,
): RectangleElement {
  return {
    ...(baseElement("rectangle", x, y, width, height) as unknown as Omit<RectangleElement, "type">),
    type: "rectangle",
    fill: "#e2e8f0",
    borderColor: "#94a3b8",
    borderWidth: 0,
    borderRadius: 8,
  };
}

export function createTextElement(
  x: number,
  y: number,
  width: number,
  height: number,
): TextElement {
  return {
    ...(baseElement("text", x, y, width, height) as unknown as Omit<TextElement, "type">),
    type: "text",
    name: "Text",
    content: "Type something",
    fontSize: 16,
    fontWeight: "normal",
    color: "#0f172a",
    textAlign: "left",
    lineHeight: 1.5,
  };
}

export function createImageElement(
  x: number,
  y: number,
  width: number,
  height: number,
): ImageElement {
  return {
    ...(baseElement("image", x, y, width, height) as unknown as Omit<ImageElement, "type">),
    type: "image",
    name: "Image",
    src: "",
    alt: "",
    objectFit: "cover",
    borderRadius: 8,
  };
}

export function createButtonElement(
  x: number,
  y: number,
  width: number,
  height: number,
): ButtonElement {
  return {
    ...(baseElement("button", x, y, width, height) as unknown as Omit<ButtonElement, "type">),
    type: "button",
    name: "Button",
    label: "Click me",
    fill: "#1d4ed8",
    textColor: "#ffffff",
    borderRadius: 99,
    fontSize: 14,
    fontWeight: "semibold",
    href: "#",
    borderColor: "transparent",
    borderWidth: 0,
  };
}

export function createElement(
  type: FreeElementType,
  x: number,
  y: number,
  width: number,
  height: number,
): FreeElement {
  switch (type) {
    case "rectangle": return createRectangleElement(x, y, width, height);
    case "text": return createTextElement(x, y, width, height);
    case "image": return createImageElement(x, y, width, height);
    case "button": return createButtonElement(x, y, width, height);
  }
}
