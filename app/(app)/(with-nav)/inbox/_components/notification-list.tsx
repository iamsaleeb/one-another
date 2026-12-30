"use client";

import {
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
import { EmptyState } from "@/components/empty-state";
import { ListCard } from "@/components/list-card";
import { Spinner } from "@/components/ui/spinner";
import { TabsContent } from "@/components/ui/tabs";
import type {
  InboxCursor,
  InboxNotification,
} from "@/domains/notifications/inbox";
import type { InboxFilter } from "./types";

const allRead = (list: InboxNotification[], readAt: string) =>
  list.map((n) => (n.readAt === null ? { ...n, readAt } : n));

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
    allRead
  );
  const { showAllRead: clearInboxDot, navReady } = useInboxRead();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Its own transition, so marking read never shows as "Loading..." on the
  // Load more button.
  const [, startMarkRead] = useTransition();

  // An effect event: marking read starts from the effect below, but is not a
  // reason for the effect to run again.
  const markAllRead = useEffectEvent(() => {
    startMarkRead(async () => {
      const readAt = new Date().toISOString();
      showListRead(readAt);
      clearInboxDot();
      const marked = await markReadAction().then(
        () => true,
        (err) => {
          console.error("[NotificationList] markReadAction failed:", err);
          return false;
        }
      );
      // Within the transition, so the optimistic read holds until the
      // refreshed page (and its unread count) arrives.
      startMarkRead(() => {
        // Kept here too: the refreshed page doesn't replace this list, so
        // the next visit to All would mark, and refresh, again.
        if (marked) setNotifications((list) => allRead(list, readAt));
        router.refresh();
      });
    });
  });

  useEffect(() => {
    if (navReady && hasUnread && filter === "all") markAllRead();
  }, [navReady, hasUnread, filter]);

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
        <EmptyState
          icon={<Bell animateOnView />}
          title={emptyTitle}
          description="You're all caught up"
        />
      );
    }

    return (
      <div className="flex flex-col gap-4 pb-6">
        <ListCard>
          {displayed.map((n) => (
            <div key={n.id} role="listitem">
              <NotificationItem notification={n} />
            </div>
          ))}
        </ListCard>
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
