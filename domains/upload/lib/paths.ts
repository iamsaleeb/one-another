export type UploadVariant = "profile" | "cover" | "response";

// Every blob lives under its uploader, `<variant>/<userId>/<filename>`, so
// ownership can be checked from the pathname alone.
export function uploadPathname(
  variant: UploadVariant,
  userId: string,
  filename: string
): string {
  return `${variant}/${userId}/${filename}`;
}

// The uploader recorded in a blob pathname, or null if it is not one of ours.
// `.` and `..` segments are refused so a path can't climb into another
// user's folder.
export function uploadOwner(pathname: string): string | null {
  const segments = pathname.replace(/^\//, "").split("/");
  const [variant, userId, ...rest] = segments;
  if (!variant || !["profile", "cover", "response"].includes(variant))
    return null;
  if (!userId || rest.length === 0) return null;
  if (segments.some((s) => s === "." || s === "..")) return null;
  return userId;
}

// Our Blob store's public host.
const BLOB_HOST = /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/;

// The host and decoded pathname of a file URL in our Blob store, or null when
// the URL points anywhere else.
function parseBlobUrl(url: string): { host: string; pathname: string } | null {
  try {
    const { protocol, hostname, pathname } = new URL(url);
    if (protocol !== "https:" || !BLOB_HOST.test(hostname)) return null;
    return { host: hostname, pathname: decodeURIComponent(pathname) };
  } catch {
    return null;
  }
}

// Whether `url` is a file in a Blob store, and so safe for the server to fetch.
export function isBlobUrl(url: string): boolean {
  return parseBlobUrl(url) !== null;
}

// The one way we write an upload's address, or null if it is not one of ours.
// Many addresses reach the same file ("?x=1", "%63over"), so compare these.
export function canonicalUploadUrl(url: string): string | null {
  const blob = parseBlobUrl(url);
  if (!blob || !uploadOwner(blob.pathname)) return null;
  const path = blob.pathname.split("/").map(encodeURIComponent).join("/");
  return `https://${blob.host}${path}`;
}

// The uploader of a file URL in our Blob store, optionally of one variant, or
// null when the URL points anywhere else.
export function uploadUrlOwner(
  url: string,
  variant?: UploadVariant
): string | null {
  const pathname = parseBlobUrl(url)?.pathname;
  if (!pathname) return null;
  if (variant && !pathname.startsWith(`/${variant}/`)) return null;
  return uploadOwner(pathname);
}
