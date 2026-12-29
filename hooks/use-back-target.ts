"use client";

import { useShownPathname } from "@/hooks/use-shown-address";
import { MANAGE_ROUTES, isManageScreen } from "@/lib/manage-routes";

// Where the top bar's back arrow goes: back through history, to a fixed
// screen, or nowhere (the screen shows the brand and search instead).
export type BackTarget = { kind: "history" } | { kind: "link"; href: string };

export function useBackTarget(): BackTarget | null {
  const pathname = useShownPathname();

  // Screens under the Manage hub always lead back to it, however they were
  // reached (a redirect after a delete, a notification, a shared link).
  if (isManageScreen(pathname))
    return { kind: "link", href: MANAGE_ROUTES.hub };

  const isDetailPage =
    pathname.startsWith("/events/") ||
    pathname.startsWith("/churches/") ||
    pathname.startsWith("/organisers/") ||
    pathname.startsWith("/series/");
  const isProfilePage = pathname.startsWith("/profile");

  return isDetailPage || isProfilePage ? { kind: "history" } : null;
}
