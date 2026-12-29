import type { Metadata } from "next";
import { getNotificationPreferencesAction } from "@/domains/notifications/actions/notifications";
import { NotificationSettings } from "@/domains/notifications/components/notification-settings";
import { PushOffCard } from "@/domains/notifications/components/push-off-card";
import { notificationTypes } from "@/domains/notifications/registry";
import { getAbility } from "@/domains/roles";
import { isPlatformAdmin } from "@/domains/roles/lib/ability";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const [preferences, ability] = await Promise.all([
    getNotificationPreferencesAction(),
    getAbility(),
  ]);

  return (
    <div className="bg-background">
      <PageHeader title="Notifications" />
      <div className="px-4 pb-8">
        <PushOffCard className="mb-4" />
        <p className="text-muted-foreground mb-4 text-sm">
          Choose which notifications you receive.
        </p>
        <NotificationSettings
          types={notificationTypes({ platformAdmin: isPlatformAdmin(ability) })}
          preferences={preferences}
        />
      </div>
    </div>
  );
}
