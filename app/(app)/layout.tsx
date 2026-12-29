import { Suspense } from "react";
import { auth } from "@/auth";
import { canCreateSomewhere, getAbility } from "@/domains/roles";
import { CreateMenu } from "@/domains/events/components/create-menu";
import { Brand } from "@/components/brand";
import { TopNav } from "@/components/top-nav";
import { PushNotificationProvider } from "@/domains/notifications/components/push-notification-provider";
import { BackButtonProvider } from "@/components/back-button-provider";
import { SessionProvider } from "@/components/session-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <div className="min-h-dvh">
        <Suspense fallback={<TopNavFallback />}>
          <TopNavServer />
        </Suspense>
        {children}
        <Suspense>
          <PushNotificationServer />
        </Suspense>
        <Suspense>
          <BackButtonProvider />
        </Suspense>
      </div>
    </SessionProvider>
  );
}

function TopNavFallback() {
  return (
    <header className="bg-background pt-safe vt-top-nav sticky top-0 z-50">
      <div className="flex h-14 items-center px-4">
        <Brand />
      </div>
      <div data-slot="top-nav-search" className="px-4 pb-3">
        <div className="bg-card h-touch w-full rounded-full border" />
      </div>
    </header>
  );
}

async function PushNotificationServer() {
  const session = await auth();
  return <PushNotificationProvider userId={session?.user?.id ?? null} />;
}

async function TopNavServer() {
  const [session, ability] = await Promise.all([auth(), getAbility()]);
  return (
    <TopNav
      user={session?.user}
      actions={
        <CreateMenu
          canCreateEvent={canCreateSomewhere(ability, "create_event")}
          canCreateSeries={canCreateSomewhere(ability, "create_series")}
        />
      }
    />
  );
}
