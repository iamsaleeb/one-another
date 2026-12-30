"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BottomNavigation,
  BottomNavigationHighlight,
  BottomNavigationHighlightItem,
  BottomNavigationItem,
  BottomNavigationLabel,
} from "@animate-ui/react/primitives/bottom-navigation";
import { Bell } from "@/components/animate-ui/icons/bell";
import { CalendarDays } from "@/components/animate-ui/icons/calendar-days";
import { House } from "@/components/animate-ui/icons/house";
import { LayoutDashboard } from "@/components/animate-ui/icons/layout-dashboard";
import { Users } from "@/components/animate-ui/icons/users";
import { useShownPathname } from "@/hooks/use-shown-address";
import { cn } from "@/lib/utils";
import { MANAGE_ROUTES, isInManage } from "@/lib/manage-routes";
import { useInboxRead } from "@/domains/notifications/components/inbox-read-provider";

const publicTabs = [
  { label: "Home", href: "/", icon: House },
  { label: "Churches", href: "/churches", icon: Users },
];

const authTabs = [
  { label: "My Events", href: "/my-events", icon: CalendarDays },
  { label: "Inbox", href: "/inbox", icon: Bell },
];

const manageTab = {
  label: "Manage",
  href: MANAGE_ROUTES.hub,
  icon: LayoutDashboard,
};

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
  const pathname = useShownPathname();
  const { markingAllRead, onNavReady } = useInboxRead();
  // Effects run once it has hydrated.
  useEffect(onNavReady, [onNavReady]);

  // The tab just tapped, shown as active while its screen loads. The route
  // takes over as soon as it changes.
  const [tapped, setTapped] = useState<string | null>(null);
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setTapped(null);
  }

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

  const current = tabs.find(({ href }) =>
    // The Manage tab stays active on every screen under the hub.
    href === manageTab.href ? isInManage(pathname) : pathname === href
  )?.href;
  const active = tapped ?? current;

  return (
    <BottomNavigation
      value={active ?? ""}
      aria-label="Main"
      // Shrinks to its icons on the way down a list; scrolling up, a tap or
      // the keyboard brings the names back.
      scrollBehavior="minimize"
      className="floating-bar vt-bottom-nav z-50"
    >
      <BottomNavigationHighlight
        // Placed within the bar. The default mode works from the position on
        // the page, so going back to a scrolled screen sends it flying.
        mode="parent"
        className="bg-tone rounded-2xl"
      >
        <ul className="flex items-stretch p-1.5">
          {tabs.map(({ label, href, icon: Icon }) => {
            const dot = dots[href];
            return (
              <li key={href} className="flex flex-1">
                <BottomNavigationHighlightItem value={href} className="flex-1">
                  <BottomNavigationItem asChild value={href}>
                    <Link
                      href={href}
                      transitionTypes={["fade"]}
                      // Not BottomNavigation's onValueChange: it ignores clicks
                      // that Link has handled.
                      onNavigate={() => setTapped(href)}
                      aria-label={dot ? `${label}, ${dot}` : undefined}
                      className={cn(
                        // `after` reaches the bar's edges, so all of it is tappable.
                        "flex w-full flex-col items-center justify-center py-2 text-xs font-medium transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5",
                        active === href
                          ? "text-primary"
                          : "text-muted-foreground"
                      )}
                    >
                      <div className="relative">
                        <Icon className="size-5" animate={active === href} />
                        {dot && (
                          <span className="bg-destructive absolute -top-0.5 -right-0.5 size-2 rounded-full" />
                        )}
                      </div>
                      <BottomNavigationLabel className="pt-1 leading-none">
                        {label}
                      </BottomNavigationLabel>
                    </Link>
                  </BottomNavigationItem>
                </BottomNavigationHighlightItem>
              </li>
            );
          })}
        </ul>
      </BottomNavigationHighlight>
    </BottomNavigation>
  );
}
