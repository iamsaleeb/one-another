"use client";

import { usePathname, useParams } from "next/navigation";

export function useShowBackButton(): boolean {
  const pathname = usePathname();
  const params = useParams();
  const id = params?.id ?? null;
  const isDetailPage =
    (pathname.startsWith("/events/") ||
      pathname.startsWith("/churches/") ||
      pathname.startsWith("/organisers/") ||
      pathname.startsWith("/series/")) &&
    id !== null;
  const isCreatePage =
    pathname === "/events/create" || pathname === "/series/create";
  const isProfilePage = pathname.startsWith("/profile");
  // Screens under the Manage hub lead back to it.
  const isManageScreen = pathname.startsWith("/manage/");
  return isDetailPage || isCreatePage || isProfilePage || isManageScreen;
}
