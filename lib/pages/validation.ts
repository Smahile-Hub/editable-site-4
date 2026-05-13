import { isSectionTypeId } from "./section-registry";
import type {
  CanvasPageSource,
  FreeElement,
  PageDocument,
  PageSectionInstance,
  StructuredPageSource,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isPageSectionInstance(
  value: unknown,
): value is PageSectionInstance {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    isSectionTypeId(value.type) &&
    isRecord(value.props)
  );
}

function isFreeElement(value: unknown): value is FreeElement {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.x !== "number" ||
    typeof value.y !== "number" ||
    typeof value.width !== "number" ||
    typeof value.height !== "number"
  ) {
    return false;
  }
  return (
    value.type === "rectangle" ||
    value.type === "text" ||
    value.type === "image" ||
    value.type === "button" ||
    (value.type === "vector" &&
      typeof value.fill === "string" &&
      typeof value.borderColor === "string" &&
      typeof value.borderWidth === "number" &&
      Array.isArray(value.points) &&
      value.points.every(
        (point) =>
          isRecord(point) &&
          typeof point.x === "number" &&
          typeof point.y === "number",
      ) &&
      typeof value.closed === "boolean")
  );
}

export function isStructuredPageSource(
  value: unknown,
): value is StructuredPageSource {
  if (!isRecord(value)) return false;
  return (
    value.version === 2 &&
    Array.isArray(value.sections) &&
    value.sections.every(isPageSectionInstance)
  );
}

export function isCanvasPageSource(
  value: unknown,
): value is CanvasPageSource {
  if (!isRecord(value)) return false;
  return (
    value.version === 3 &&
    Array.isArray(value.sections) &&
    value.sections.every(isPageSectionInstance) &&
    Array.isArray(value.elements) &&
    value.elements.every(isFreeElement) &&
    (value.customCss === undefined || typeof value.customCss === "string") &&
    (value.customJs === undefined || typeof value.customJs === "string")
  );
}

export function isValidPageSource(
  value: unknown,
): value is StructuredPageSource | CanvasPageSource {
  return isStructuredPageSource(value) || isCanvasPageSource(value);
}

export function isPageDocument(value: unknown): value is PageDocument {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.slug === "string" &&
    (value.status === "draft" || value.status === "published") &&
    isValidPageSource(value.source) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}
