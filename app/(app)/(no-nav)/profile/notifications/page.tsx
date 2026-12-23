import type { Metadata } from "next";
import { getNotificationPreferencesAction } from "@/domains/notifications/actions/notifications";
import { NotificationSettings } from "@/domains/notifications/components/notification-settings";
import { notificationTypes } from "@/domains/notifications/registry";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const preferences = await getNotificationPreferencesAction();

  return (
    <div className="bg-background">
      <PageHeader title="Notifications" />
      <div className="px-4 pb-8">
        <p className="text-muted-foreground mb-4 text-sm">
          Choose which notifications you receive.
        </p>
        <NotificationSettings
          types={notificationTypes()}
          preferences={preferences}
        />
      </div>
    </div>
  );
}
