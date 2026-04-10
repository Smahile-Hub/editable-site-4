import "server-only";

import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import { createSeedPages } from "@/lib/pages/seed-pages";
import { createEmptyPageSource } from "@/lib/pages/source";
import {
  isPageDocument,
  isStructuredPageSource,
} from "@/lib/pages/validation";

import { assertSlugAllowed, normalizeSlug } from "./slug";
import type {
  CreatePageInput,
  PageDocument,
  PageSummary,
  SavePageContentInput,
  UpdatePageMetadataInput,
} from "./types";

export interface PageStore {
  createPage(input?: CreatePageInput): Promise<PageDocument>;
  deletePage(id: string): Promise<void>;
  getPageById(id: string): Promise<PageDocument | null>;
  getPageBySlug(slug: string): Promise<PageDocument | null>;
  getPublishedPageBySlug(slug: string): Promise<PageDocument | null>;
  listPages(): Promise<PageSummary[]>;
  publishPage(id: string): Promise<PageDocument>;
  savePageContent(id: string, input: SavePageContentInput): Promise<PageDocument>;
  unpublishPage(id: string): Promise<PageDocument>;
  updatePageMetadata(
    id: string,
    input: UpdatePageMetadataInput,
  ): Promise<PageDocument>;
}

const CONTENT_STORAGE_DIR = path.join(process.cwd(), "data", "pages");

let initializeStorePromise: Promise<void> | null = null;

function toSummary(page: PageDocument): PageSummary {
  return {
    id: page.id,
    title: page.title,
    slug: page.slug,
    status: page.status,
    createdAt: page.createdAt,
    updatedAt: page.updatedAt,
  };
}

function normalizeTitle(title: string | undefined) {
  return title?.trim() || "Untitled Page";
}

function pagePathFor(id: string) {
  return path.join(CONTENT_STORAGE_DIR, `${id}.json`);
}

async function writeJsonFile(filePath: string, value: unknown) {
  const temporaryPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  await fs.writeFile(temporaryPath, JSON.stringify(value, null, 2), "utf8");
  await fs.rename(temporaryPath, filePath);
}

async function writePage(page: PageDocument) {
  await writeJsonFile(pagePathFor(page.id), page);
}

async function readPage(filePath: string) {
  const source = await fs.readFile(filePath, "utf8");
  const parsed = JSON.parse(source) as unknown;

  if (!isPageDocument(parsed)) {
    throw new Error(`Invalid page document at ${path.basename(filePath)}.`);
  }

  return parsed;
}

async function resetToSeedPages(pageFiles: string[]) {
  await Promise.all(
    pageFiles.map(async (filePath) => {
      await fs.unlink(filePath).catch(() => undefined);
    }),
  );

  const seededPages = createSeedPages();
  await Promise.all(seededPages.map((page) => writePage(page)));
}

async function ensureStoreReady() {
  if (!initializeStorePromise) {
    initializeStorePromise = (async () => {
      await fs.mkdir(CONTENT_STORAGE_DIR, { recursive: true });

      const entries = await fs.readdir(CONTENT_STORAGE_DIR, {
        withFileTypes: true,
      });
      const pageFiles = entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => path.join(CONTENT_STORAGE_DIR, entry.name));

      if (!pageFiles.length) {
        const seededPages = createSeedPages();
        await Promise.all(seededPages.map((page) => writePage(page)));
        return;
      }

      const parsedPages = await Promise.allSettled(
        pageFiles.map((filePath) => readPage(filePath)),
      );
      const hasInvalidPage = parsedPages.some(
        (result) => result.status === "rejected",
      );

      if (hasInvalidPage) {
        await resetToSeedPages(pageFiles);
      }
    })();
  }

  await initializeStorePromise;
}

async function readAllPages() {
  await ensureStoreReady();

  const entries = await fs.readdir(CONTENT_STORAGE_DIR, { withFileTypes: true });
  const pageFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => path.join(CONTENT_STORAGE_DIR, entry.name));

  const pages = await Promise.all(pageFiles.map((filePath) => readPage(filePath)));

  return pages.sort((left, right) => {
    if (left.slug === "home") {
      return -1;
    }

    if (right.slug === "home") {
      return 1;
    }

    return right.updatedAt.localeCompare(left.updatedAt);
  });
}

async function ensureUniqueSlug(slug: string, excludeId?: string) {
  const pages = await readAllPages();

  const inUse = pages.some((page) => page.slug === slug && page.id !== excludeId);

  if (inUse) {
    throw new Error(`The slug "${slug}" is already in use.`);
  }
}

async function getUniqueSlug(baseSlug: string, excludeId?: string) {
  const pages = await readAllPages();
  let candidate = assertSlugAllowed(baseSlug);
  let suffix = 2;

  while (pages.some((page) => page.slug === candidate && page.id !== excludeId)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

async function requirePage(id: string) {
  const page = await pageStore.getPageById(id);

  if (!page) {
    throw new Error("Page not found.");
  }

  return page;
}

export const pageStore: PageStore = {
  async listPages() {
    const pages = await readAllPages();
    return pages.map(toSummary);
  },

  async getPageById(id) {
    await ensureStoreReady();

    try {
      return await readPage(pagePathFor(id));
    } catch {
      return null;
    }
  },

  async getPageBySlug(slug) {
    const normalizedSlug = normalizeSlug(slug);
    const pages = await readAllPages();

    return pages.find((page) => page.slug === normalizedSlug) ?? null;
  },

  async getPublishedPageBySlug(slug) {
    const page = await this.getPageBySlug(slug);

    if (!page || page.status !== "published") {
      return null;
    }

    return page;
  },

  async createPage(input = {}) {
    const title = normalizeTitle(input.title);
    const slugBase = assertSlugAllowed(input.slug ?? title);
    const slug = await getUniqueSlug(slugBase);
    const timestamp = new Date().toISOString();
    const source = createEmptyPageSource();

    const page: PageDocument = {
      id: crypto.randomUUID(),
      title,
      slug,
      status: "draft",
      source,
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    await ensureStoreReady();
    await writePage(page);

    return page;
  },

  async updatePageMetadata(id, input) {
    const existingPage = await requirePage(id);
    const title =
      input.title === undefined ? existingPage.title : normalizeTitle(input.title);
    const desiredSlug =
      input.slug === undefined ? existingPage.slug : assertSlugAllowed(input.slug);
    const status = input.status ?? existingPage.status;

    await ensureUniqueSlug(desiredSlug, id);

    const nextPage: PageDocument = {
      ...existingPage,
      title,
      slug: desiredSlug,
      status,
      updatedAt: new Date().toISOString(),
    };

    await writePage(nextPage);

    return nextPage;
  },

  async savePageContent(id, input) {
    const existingPage = await requirePage(id);

    if (!isStructuredPageSource(input.source)) {
      throw new Error("Invalid page source.");
    }

    const nextPage: PageDocument = {
      ...existingPage,
      source: input.source,
      updatedAt: new Date().toISOString(),
    };

    await writePage(nextPage);

    return nextPage;
  },

  async publishPage(id) {
    return this.updatePageMetadata(id, { status: "published" });
  },

  async unpublishPage(id) {
    return this.updatePageMetadata(id, { status: "draft" });
  },

  async deletePage(id) {
    await ensureStoreReady();

    try {
      await fs.unlink(pagePathFor(id));
    } catch {
      throw new Error("Page not found.");
    }
  },
};
