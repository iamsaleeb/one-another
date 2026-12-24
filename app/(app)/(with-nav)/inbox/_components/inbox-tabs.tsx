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

  // Key resets NotificationList state when the server delivers refreshed data
  // (e.g. after markReadAction + router.refresh() changes readAt values).
  // Changes on item count changes or when the first item's readAt flips.
  const listKey = `${initialNotifications.length}-${initialNotifications[0]?.readAt ?? "unread"}`;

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
