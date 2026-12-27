// The Manage hub and the screens under it (see GLOSSARY: Manage hub). Every
// link, redirect and path check uses these, so a screen moves in one place.
export const MANAGE_ROUTES = {
  hub: "/manage",
  churches: "/manage/churches",
  organisers: "/manage/organisers",
  events: "/manage/events",
  reports: "/manage/reports",
} as const;

// A screen under the hub, not the hub itself.
export function isManageScreen(pathname: string): boolean {
  return pathname.startsWith(`${MANAGE_ROUTES.hub}/`);
}

// The hub or any screen under it.
export function isInManage(pathname: string): boolean {
  return pathname === MANAGE_ROUTES.hub || isManageScreen(pathname);
}
