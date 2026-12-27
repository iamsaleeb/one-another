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

// The uploader of a file URL in our Blob store, optionally of one variant, or
// null when the URL points anywhere else.
export function uploadUrlOwner(
  url: string,
  variant?: UploadVariant
): string | null {
  let pathname: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || !BLOB_HOST.test(parsed.hostname))
      return null;
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    return null;
  }
  if (variant && !pathname.startsWith(`/${variant}/`)) return null;
  return uploadOwner(pathname);
}
