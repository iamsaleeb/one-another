import { Suspense } from "react";
import { auth } from "@/auth";
import { getAbility, hasAnyGrant } from "@/domains/roles";
import { BottomNav } from "@/components/bottom-nav";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { CreateEventFAB } from "@/domains/events/components/create-event-fab";
import { getCachedUnreadCount } from "@/domains/notifications/actions/data";
import { BottomBar } from "@/components/bottom-bar";

export default function NavLayout({ children }: { children: React.ReactNode }) {
  return (
    <div>
      <Suspense fallback={<NavShellFallback />}>
        <NavShell />
      </Suspense>
      <main className="pb-nav">
        <PullToRefresh>{children}</PullToRefresh>
      </main>
    </div>
  );
}

function NavShellFallback() {
  return (
    <BottomBar as="nav" className="z-50">
      <div className="h-16" />
    </BottomBar>
  );
}

async function NavShell() {
  const [session, ability] = await Promise.all([auth(), getAbility()]);
  const isAuthenticated = !!session?.user;
  // Subject-type checks ask "somewhere": true if any rule could allow it.
  const canManage = hasAnyGrant(ability);
  const isAdmin = ability.can("manage_members", "Church");
  const canCreateSeries = ability.can("create", "Series");
  const unreadCount = session?.user?.id
    ? await getCachedUnreadCount(session.user.id)
    : 0;

  return (
    <>
      <BottomNav
        isAuthenticated={isAuthenticated}
        canManage={canManage}
        isAdmin={isAdmin}
        unreadCount={unreadCount}
      />
      <CreateEventFAB
        canManage={canManage || isAdmin}
        canCreateSeries={canCreateSeries}
      />
    </>
  );
}
