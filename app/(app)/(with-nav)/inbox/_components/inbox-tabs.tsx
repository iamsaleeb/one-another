"use client";

import { useState } from "react";
import { Tabs, TabsBar, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotificationList } from "./notification-list";
import type {
  InboxCursor,
  InboxNotification,
} from "@/domains/notifications/inbox";
import { isInboxFilter, type InboxFilter } from "./types";

export function InboxTabs({
  initialNotifications,
  nextCursor,
}: {
  initialNotifications: InboxNotification[];
  nextCursor: InboxCursor | null;
}) {
  const [active, setActive] = useState<InboxFilter>("all");

  // Starts the list over when a new notification arrives. Not when these are
  // marked read, which the list shows by itself: that comes back just after the
  // Inbox opens, and new links would lose a tap being made on the old ones.
  const listKey = `${initialNotifications.length}-${initialNotifications[0]?.id}`;

  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        if (isInboxFilter(value)) setActive(value);
      }}
      className="gap-3 px-4"
    >
      <TabsBar className="-mx-4">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
        </TabsList>
      </TabsBar>
      <NotificationList
        key={listKey}
        initialNotifications={initialNotifications}
        nextCursor={nextCursor}
        filter={active}
      />
    </Tabs>
  );
}
