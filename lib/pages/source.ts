import { getSectionDefinition } from "./section-registry";
import type {
  PageSectionInstance,
  SectionTypeId,
  StructuredPageSource,
} from "./types";

function createId() {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }

  return `section-${Date.now()}-${Math.round(Math.random() * 1_000_000)}`;
}

export function createEmptyPageSource(): StructuredPageSource {
  return {
    version: 2,
    sections: [],
  };
}

export function createSectionInstance(
  type: SectionTypeId,
  props: Record<string, unknown> = {},
): PageSectionInstance {
  const definition = getSectionDefinition(type);

  return {
    id: createId(),
    type,
    props: {
      ...definition.defaultProps,
      ...props,
    },
  };
}
