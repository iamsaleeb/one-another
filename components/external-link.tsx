"use client";

import { openExternal } from "@/lib/native/open-external";
import { isNativeApp } from "@/lib/native/platform";

// A link to a page outside the app. On the web it opens a new tab; in the
// app it opens an in-app browser the user closes to come straight back,
// instead of handing them off to Safari or Chrome.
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
        openExternal(href).catch(() => {});
      }}
      {...props}
    />
  );
}
