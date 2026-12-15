"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Church,
  CalendarDays,
  Wrench,
  ShieldCheck,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useInboxRead } from "@/domains/notifications/components/inbox-read-provider";
import { BottomBar } from "@/components/bottom-bar";

const publicTabs = [
  { label: "Home", href: "/", icon: Home },
  { label: "Churches", href: "/churches", icon: Church },
];

const authTabs = [
  { label: "My Events", href: "/my-events", icon: CalendarDays },
  { label: "Inbox", href: "/inbox", icon: Bell },
];

const manageTab = { label: "Manage", href: "/manage", icon: Wrench };
const adminTab = { label: "Admin", href: "/admin", icon: ShieldCheck };

interface BottomNavProps {
  isAuthenticated?: boolean;
  canManage?: boolean;
  isAdmin?: boolean;
  unreadCount?: number;
}

export function BottomNav({
  isAuthenticated,
  canManage,
  isAdmin,
  unreadCount = 0,
}: BottomNavProps) {
  const pathname = usePathname();
  const { markingAllRead } = useInboxRead();

  const tabs = isAuthenticated
    ? isAdmin
      ? [...publicTabs, ...authTabs, manageTab, adminTab]
      : canManage
        ? [...publicTabs, ...authTabs, manageTab]
        : [...publicTabs, ...authTabs]
    : publicTabs;

  return (
    <BottomBar asChild className="z-50">
      <nav>
        <div className="flex h-16 items-center justify-around px-2">
          {tabs.map(({ label, href, icon: Icon }) => {
            const isActive = pathname === href;
            // Hidden while the Inbox marks everything read, before the server's
            // new count arrives; it comes back if marking fails.
            const showDot =
              href === "/inbox" && unreadCount > 0 && !markingAllRead;
            return (
              <Link
                key={href}
                href={href}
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
                      "size-6 transition-transform",
                      isActive && "scale-110"
                    )}
                  />
                  {showDot && (
                    <span className="bg-destructive absolute -top-0.5 -right-0.5 size-2 rounded-full" />
                  )}
                </div>
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </BottomBar>
  );
}
