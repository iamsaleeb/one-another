"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Church, CalendarDays, Wrench, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { MANAGE_ROUTES, isInManage } from "@/lib/manage-routes";
import { useInboxRead } from "@/domains/notifications/components/inbox-read-provider";

const publicTabs = [
  { label: "Home", href: "/", icon: Home },
  { label: "Churches", href: "/churches", icon: Church },
];

const authTabs = [
  { label: "My Events", href: "/my-events", icon: CalendarDays },
  { label: "Inbox", href: "/inbox", icon: Bell },
];

const manageTab = { label: "Manage", href: MANAGE_ROUTES.hub, icon: Wrench };

interface BottomNavProps {
  isAuthenticated?: boolean;
  canManage?: boolean;
  unreadCount?: number;
  // Something on the Manage hub waits for the user, such as an Access
  // request to review.
  needsAttention?: boolean;
}

export function BottomNav({
  isAuthenticated,
  canManage,
  unreadCount = 0,
  needsAttention = false,
}: BottomNavProps) {
  const pathname = usePathname();
  const { markingAllRead } = useInboxRead();

  // A tab with a dot names what it marks, so the dot is spoken too. The
  // Inbox's hides while it marks everything read, before the server's new
  // count arrives; it comes back if marking fails.
  const dots: Record<string, string | undefined> = {
    "/inbox": unreadCount > 0 && !markingAllRead ? "unread" : undefined,
    [manageTab.href]: needsAttention ? "needs attention" : undefined,
  };

  const tabs = isAuthenticated
    ? canManage
      ? [...publicTabs, ...authTabs, manageTab]
      : [...publicTabs, ...authTabs]
    : publicTabs;

  return (
    <nav className="pb-safe bg-card keyboard-open:hidden fixed right-0 bottom-0 left-0 z-50 shadow-[0px_-2px_31px_0px_#0000001A]">
      <div className="flex h-16 items-center justify-around px-2">
        {tabs.map(({ label, href, icon: Icon }) => {
          // The Manage tab stays active on every screen under the hub.
          const isActive =
            href === manageTab.href ? isInManage(pathname) : pathname === href;
          const dot = dots[href];
          return (
            <Link
              key={href}
              href={href}
              aria-label={dot ? `${label}, ${dot}` : undefined}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-xs font-medium transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div className="relative">
                <Icon
                  className={cn(
                    "size-5 transition-transform",
                    isActive && "scale-110"
                  )}
                />
                {dot && (
                  <span className="bg-destructive absolute -top-0.5 -right-0.5 size-2 rounded-full" />
                )}
              </div>
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
