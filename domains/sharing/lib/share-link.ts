import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

export interface SharedLink {
  title: string;
  url: string;
}

// `closed` is the person changing their mind, which is not a failure.
export type ShareResult = "shared" | "closed" | "copied" | "failed";

// The share plugin rejects with only a message. The second is a double tap.
const CLOSED = ["Share canceled", "Can't share while sharing is in progress"];

// Opens the phone's share sheet, in the app or its browser. Everywhere else,
// or when that fails, copies the link.
export async function shareLink(link: SharedLink): Promise<ShareResult> {
  const openSheet = shareSheet();
  if (openSheet) {
    try {
      await openSheet(link);
      return "shared";
    } catch (err) {
      if (isClosed(err)) return "closed";
    }
  }
  try {
    await navigator.clipboard.writeText(link.url);
    return "copied";
  } catch {
    return "failed";
  }
}

function shareSheet(): ((link: SharedLink) => Promise<unknown>) | null {
  if (Capacitor.isNativePlatform()) {
    // Missing from app builds older than the plugin.
    return Capacitor.isPluginAvailable("Share")
      ? (link) => Share.share(link)
      : null;
  }
  // Desktop browsers may have one too, but there a link is easier to paste.
  const onPhone = window.matchMedia("(pointer: coarse)").matches;
  return onPhone && "share" in navigator && navigator.share
    ? (link) => navigator.share(link)
    : null;
}

function isClosed(err: unknown): boolean {
  if (!(err instanceof Error || err instanceof DOMException)) return false;
  return err.name === "AbortError" || CLOSED.includes(err.message);
}
