import { Suspense } from "react";
import { auth } from "@/auth";
import { getAbility, hasAnyGrant } from "@/domains/roles";
import { BottomNav } from "@/components/bottom-nav";
import { CreateEventFAB } from "@/domains/events/components/create-event-fab";
import { getCachedUnreadCount } from "@/domains/notifications/actions/data";
import { InboxReadProvider } from "@/domains/notifications/components/inbox-read-provider";
import { BottomBar } from "@/components/bottom-bar";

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
    <BottomBar asChild className="z-50">
      <nav>
        <div className="h-16" />
      </nav>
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
