import "server-only";

import { del, get, list, put } from "@vercel/blob";

export function isBlobJsonStorageEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function assertWritableStorageConfigured() {
  if (process.env.VERCEL && !isBlobJsonStorageEnabled()) {
    throw new Error(
      "This deployed editor needs persistent storage. Add Vercel Blob to the project so BLOB_READ_WRITE_TOKEN is available, then redeploy.",
    );
  }
}

function getBlobToken() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;

  if (!token) {
    throw new Error("BLOB_READ_WRITE_TOKEN is not configured.");
  }

  return token;
}

export async function readJsonBlob(pathname: string) {
  const token = getBlobToken();
  const result = await get(pathname, {
    access: "private",
    token,
    useCache: false,
  });

  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }

  const text = await new Response(result.stream).text();
  return JSON.parse(text) as unknown;
}

export async function writeJsonBlob(pathname: string, value: unknown) {
  const token = getBlobToken();

  await put(pathname, JSON.stringify(value, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 60,
    contentType: "application/json",
    token,
  });
}

export async function deleteJsonBlobs(pathnames: string[]) {
  if (!pathnames.length) {
    return;
  }

  await del(pathnames, { token: getBlobToken() });
}

export async function listJsonBlobPathnames(prefix: string) {
  const token = getBlobToken();
  const pathnames: string[] = [];
  let cursor: string | undefined;

  do {
    const result = await list({
      cursor,
      limit: 1000,
      prefix,
      token,
    });

    pathnames.push(
      ...result.blobs
        .map((blob) => blob.pathname)
        .filter((pathname) => pathname.endsWith(".json")),
    );
    cursor = result.cursor;
  } while (cursor);

  return pathnames;
}
