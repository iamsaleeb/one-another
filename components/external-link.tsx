"use client";

import { openExternal } from "@/lib/native/open-external";
import { isNativeApp } from "@/lib/native/platform";

// A link that opens beside the current screen rather than replacing it: a
// page outside the app, or one of ours (the Terms) read mid-task. On the web
// it opens a new tab; in the app, an in-app browser the user closes to come
// straight back to where they were, instead of a hand-off to Safari or
// Chrome. A relative href resolves against the current page.
export function ExternalLink({
  href,
  onClick,
  ...props
}: Omit<React.ComponentProps<"a">, "target" | "rel"> & { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || !isNativeApp()) return;
        e.preventDefault();
        openExternal(new URL(href, window.location.href).href).catch(() => {});
      }}
      {...props}
    />
  );
}
