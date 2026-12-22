"use client";

import {
  Fragment,
  useEffect,
  useEffectEvent,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import { Bell } from "@/components/animate-ui/icons/bell";
import { NotificationItem } from "@/domains/notifications/components/notification-item";
import { useInboxRead } from "@/domains/notifications/components/inbox-read-provider";
import {
  markReadAction,
  loadMoreNotificationsAction,
} from "@/domains/notifications/actions/notifications";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ItemGroup, ItemSeparator } from "@/components/ui/item";
import { Spinner } from "@/components/ui/spinner";
import { TabsContent } from "@/components/ui/tabs";
import type {
  InboxCursor,
  InboxNotification,
} from "@/domains/notifications/inbox";
import type { InboxFilter } from "./types";

// The Inbox's two tab panels. One component, so both share the notifications
// loaded so far and what has been marked read.
export function NotificationList({
  initialNotifications,
  nextCursor: initialCursor,
  filter,
}: {
  initialNotifications: InboxNotification[];
  // Where the next page starts; null when there is none.
  nextCursor: InboxCursor | null;
  filter: InboxFilter;
}) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [nextCursor, setNextCursor] = useState(initialCursor);
  const hasUnread = notifications.some((n) => n.readAt === null);
  // Shown read as soon as the Inbox marks them, before the server answers;
  // back to unread if marking fails.
  const [shownNotifications, showListRead] = useOptimistic(
    notifications,
    (list: InboxNotification[], readAt: string) =>
      list.map((n) => (n.readAt === null ? { ...n, readAt } : n))
  );
  const { showAllRead: clearInboxDot } = useInboxRead();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Its own transition, so marking read never shows as "Loading..." on the
  // Load more button.
  const [, startMarkRead] = useTransition();

  // An effect event: marking read starts from the effect below, but is not a
  // reason for the effect to run again.
  const markAllRead = useEffectEvent(() => {
    startMarkRead(async () => {
      showListRead(new Date().toISOString());
      clearInboxDot();
      await markReadAction().catch((err) =>
        console.error("[NotificationList] markReadAction failed:", err)
      );
      // Within the transition, so the optimistic read holds until the
      // refreshed page (and its unread count) arrives.
      startMarkRead(() => router.refresh());
    });
  });

  useEffect(() => {
    if (hasUnread && filter === "all") markAllRead();
  }, [hasUnread, filter]);

  function handleLoadMore() {
    if (!nextCursor) return;
    startTransition(async () => {
      const result = await loadMoreNotificationsAction(nextCursor);
      setNotifications((prev) => [...prev, ...result.items]);
      setNextCursor(result.nextCursor);
    });
  }

  function renderPanel(displayed: InboxNotification[], emptyTitle: string) {
    if (displayed.length === 0) {
      return (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Bell animateOnView />
            </EmptyMedia>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            <EmptyDescription>You&apos;re all caught up</EmptyDescription>
          </EmptyHeader>
        </Empty>
      );
    }

    return (
      <div className="flex flex-col gap-4 px-4 pb-6">
        <Card className="gap-0 overflow-hidden py-0">
          <ItemGroup>
            {displayed.map((n, i) => (
              <Fragment key={n.id}>
                {i > 0 && <ItemSeparator />}
                <NotificationItem notification={n} />
              </Fragment>
            ))}
          </ItemGroup>
        </Card>
        {nextCursor && (
          <Button
            variant="outline"
            className="w-full"
            onClick={handleLoadMore}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Spinner />
                Loading...
              </>
            ) : (
              "Load more"
            )}
          </Button>
        )}
      </div>
    );
  }

  return (
    <>
      <TabsContent value="all">
        {renderPanel(shownNotifications, "No notifications yet")}
      </TabsContent>
      <TabsContent value="unread">
        {renderPanel(
          shownNotifications.filter((n) => n.readAt === null),
          "No unread notifications"
        )}
      </TabsContent>
    </>
  );
}
