"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NotificationList } from "./notification-list";
import type { InboxNotification } from "@/domains/notifications/inbox";
import { isInboxFilter, type InboxFilter } from "./types";

export function InboxTabs({
  initialNotifications,
  hasMore,
}: {
  initialNotifications: InboxNotification[];
  hasMore: boolean;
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
      className="gap-5 pt-2"
    >
      <div className="bg-muted/20 sticky top-0 z-10 px-4 pt-2 backdrop-blur-sm">
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
        </TabsList>
      </div>
      <NotificationList
        key={listKey}
        initialNotifications={initialNotifications}
        hasMore={hasMore}
        filter={active}
      />
    </Tabs>
  );
}
