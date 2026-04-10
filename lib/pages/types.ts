export type PageStatus = "draft" | "published";

export type SectionTypeId =
  | "navbar"
  | "hero"
  | "logoStrip"
  | "featureGrid"
  | "testimonial"
  | "ctaBand"
  | "footer";

export interface PageSectionInstance {
  id: string;
  type: SectionTypeId;
  props: Record<string, unknown>;
}

export interface StructuredPageSource {
  version: 2;
  sections: PageSectionInstance[];
}

export interface PageDocument {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  source: StructuredPageSource;
  createdAt: string;
  updatedAt: string;
}

export interface PageSummary {
  id: string;
  title: string;
  slug: string;
  status: PageStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePageInput {
  title?: string;
  slug?: string;
}

export interface UpdatePageMetadataInput {
  title?: string;
  slug?: string;
  status?: PageStatus;
}

export interface SavePageContentInput {
  source: StructuredPageSource;
}
