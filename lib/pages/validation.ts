import { isSectionTypeId } from "./section-registry";
import type {
  PageDocument,
  PageSectionInstance,
  StructuredPageSource,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isPageSectionInstance(value: unknown): value is PageSectionInstance {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    isSectionTypeId(value.type) &&
    isRecord(value.props)
  );
}

export function isStructuredPageSource(
  value: unknown,
): value is StructuredPageSource {
  if (!isRecord(value)) {
    return false;
  }

  return (
    value.version === 2 &&
    Array.isArray(value.sections) &&
    value.sections.every(isPageSectionInstance)
  );
}

export function isPageDocument(value: unknown): value is PageDocument {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.slug === "string" &&
    (value.status === "draft" || value.status === "published") &&
    isStructuredPageSource(value.source) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}
