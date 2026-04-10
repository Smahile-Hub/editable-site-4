const RESERVED_ROOT_SEGMENTS = new Set(["admin", "api", "_next"]);

function slugifySegment(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function normalizeSlug(input: string) {
  const trimmed = input.trim();

  if (!trimmed || trimmed === "/") {
    return "home";
  }

  const segments = trimmed
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .map((segment) => slugifySegment(segment))
    .filter(Boolean);

  return segments.join("/") || "home";
}

export function assertSlugAllowed(input: string) {
  const normalized = normalizeSlug(input);
  const [rootSegment] = normalized.split("/");

  if (RESERVED_ROOT_SEGMENTS.has(rootSegment)) {
    throw new Error(
      `The slug "${normalized}" is reserved by the application. Choose a different path.`,
    );
  }

  return normalized;
}

export function slugToPath(slug: string) {
  const normalized = normalizeSlug(slug);

  return normalized === "home" ? "/" : `/${normalized}`;
}
