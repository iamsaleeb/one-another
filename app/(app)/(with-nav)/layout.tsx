import { Suspense } from "react";
import { auth } from "@/auth";
import { getAbility, hasAnyGrant } from "@/domains/roles";
import { BottomNav } from "@/components/bottom-nav";
import { CreateEventFAB } from "@/domains/events/components/create-event-fab";
import { getCachedUnreadCount } from "@/domains/notifications/actions/data";
import { InboxReadProvider } from "@/domains/notifications/components/inbox-read-provider";
import { countRequestsToReview } from "@/domains/access-requests/dal/to-review";

export default function NavLayout({ children }: { children: React.ReactNode }) {
  // Shared by the Inbox and the bottom nav, so marking read clears the dot.
  return (
    <InboxReadProvider>
      <Suspense fallback={<NavShellFallback />}>
        <NavShell />
      </Suspense>
      <main className="pb-nav">{children}</main>
    </InboxReadProvider>
  );
}

function NavShellFallback() {
  return (
    <nav className="pb-safe bg-card fixed right-0 bottom-0 left-0 z-50 shadow-[0px_-2px_31px_0px_#0000001A]">
      <div className="h-16" />
    </nav>
  );
}

async function NavShell() {
  const [session, ability] = await Promise.all([auth(), getAbility()]);
  const isAuthenticated = !!session?.user;
  // Subject-type checks ask "somewhere": true if any rule could allow it.
  const canManage = hasAnyGrant(ability);
  const canCreateSeries = ability.can("create", "Series");
  const userId = session?.user?.id;
  const [unreadCount, toReview] = userId
    ? await Promise.all([
        getCachedUnreadCount(userId),
        canManage ? countRequestsToReview(userId, ability) : 0,
      ])
    : [0, 0];

  return (
    <>
      <BottomNav
        isAuthenticated={isAuthenticated}
        canManage={canManage}
        unreadCount={unreadCount}
        needsAttention={toReview > 0}
      />
      <CreateEventFAB canManage={canManage} canCreateSeries={canCreateSeries} />
    </>
  );
}
