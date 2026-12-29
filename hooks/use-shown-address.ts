"use client";

import { useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// The router's address, for parts of the app that stay put while pages change,
// such as the top bar. They stream in, so someone can tap a link before one has
// hydrated. The router then already names the new page, while the HTML is still
// that of the page that was loaded: rendering from the router's address would
// not match it. While hydrating, these give the address the page was loaded at,
// and straight after it the router's.

const never = () => () => {};

function useHydrating(): boolean {
  return useSyncExternalStore(
    never,
    () => false,
    () => true
  );
}

// Null on the server, where the router's address is the page's own.
function loadedAddress(): URL | null {
  if (typeof window === "undefined") return null;
  const [page] = performance.getEntriesByType("navigation");
  return page ? new URL(page.name) : null;
}

export function useShownPathname(): string {
  const pathname = usePathname();
  const loaded = useHydrating() ? loadedAddress() : null;
  return loaded?.pathname ?? pathname;
}

export function useShownSearchParams(): Pick<URLSearchParams, "get"> {
  const searchParams = useSearchParams();
  const loaded = useHydrating() ? loadedAddress() : null;
  return loaded?.searchParams ?? searchParams;
}
