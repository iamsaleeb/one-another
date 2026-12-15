"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { NotificationList } from "./notification-list";
import type { InboxNotification } from "@/domains/notifications/inbox";
import { isInboxFilter, type InboxFilter } from "./types";
import { StickyBar } from "@/components/sticky-bar";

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
    <div className="flex flex-col gap-5 pt-2">
      <StickyBar className="px-4">
        <ToggleGroup
          type="single"
          variant="segment"
          spacing={2}
          value={active}
          onValueChange={(value) => {
            // Empty string means clicking the active item (deselect attempt); keep current tab
            if (isInboxFilter(value)) setActive(value);
          }}
        >
          <ToggleGroupItem value="all">All</ToggleGroupItem>
          <ToggleGroupItem value="unread">Unread</ToggleGroupItem>
          <ToggleGroupItem value="requests">Requests</ToggleGroupItem>
        </ToggleGroup>
      </StickyBar>
      <NotificationList
        key={listKey}
        initialNotifications={initialNotifications}
        hasMore={hasMore}
        filter={active}
      />
    </div>
  );
}
