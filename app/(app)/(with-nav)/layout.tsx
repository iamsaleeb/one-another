import { Suspense } from "react";
import { auth } from "@/auth";
import { getAbility, hasAnyGrant } from "@/domains/roles";
import { BottomNav } from "@/components/bottom-nav";
import { getCachedUnreadCount } from "@/domains/notifications/actions/data";
import { InboxReadProvider } from "@/domains/notifications/components/inbox-read-provider";
import { needsAttention } from "@/domains/manage/hub";

export default function NavLayout({ children }: { children: React.ReactNode }) {
  // Shared by the Inbox and the bottom nav, so marking read clears the dot.
  return (
    <InboxReadProvider>
      <Suspense fallback={<NavShellFallback />}>
        <NavShell />
      </Suspense>
      <main className="pb-floating-bar">{children}</main>
    </InboxReadProvider>
  );
}

function NavShellFallback() {
  return (
    <nav className="floating-bar vt-bottom-nav z-50 h-(--floating-bar-height)" />
  );
}

async function NavShell() {
  const [session, ability] = await Promise.all([auth(), getAbility()]);
  const isAuthenticated = !!session?.user;
  const canManage = hasAnyGrant(ability);
  const userId = session?.user?.id;
  const [unreadCount, attention] = userId
    ? await Promise.all([
        getCachedUnreadCount(userId),
        needsAttention(userId, ability),
      ])
    : [0, false];

  return (
    <BottomNav
      isAuthenticated={isAuthenticated}
      canManage={canManage}
      unreadCount={unreadCount}
      needsAttention={attention}
    />
  );
}
