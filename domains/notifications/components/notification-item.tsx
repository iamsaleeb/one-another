import Link from "next/link";
import { type ElementType } from "react";
import type { NotificationType } from "@prisma/client";
import {
  Ban,
  Bell,
  Bookmark,
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  Church,
  FilePen,
  Flag,
  Hourglass,
  Repeat,
  ShieldCheck,
  ShieldMinus,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { InboxNotification } from "@/domains/notifications/inbox";
import { isAppPath } from "@/lib/app-path";

const TYPE_ICON: Record<NotificationType, ElementType> = {
  EVENT_REMINDER: Bell,
  NEW_SERIES_SESSION: Repeat,
  EVENT_CANCELLED: CalendarX,
  ROLE_REQUEST_RECEIVED: UserPlus,
  ROLE_REQUEST_OUTCOME: UserCheck,
  EVENT_CHANGED: CalendarClock,
  EVENT_BACK_ON: CalendarCheck,
  SERIES_CANCELLED: CalendarX,
  SERIES_BACK_ON: CalendarCheck,
  CHURCH_NEW_EVENTS: CalendarPlus,
  EVENT_REGISTRATIONS: Users,
  ROLE_GRANTED: ShieldCheck,
  ROLE_REMOVED: ShieldMinus,
  NUDGE_SAVED_NOT_JOINED: Bookmark,
  NUDGE_DRAFT_UNPUBLISHED: FilePen,
  NUDGE_REQUESTS_WAITING: Hourglass,
  NUDGE_GET_STARTED: Church,
  CONTENT_REMOVED: Ban,
  CONTENT_REPORTED: Flag,
};

function getHref(data: unknown): string | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const d = data as Record<string, unknown>;
  return isAppPath(d.url) ? d.url : null;
}

export function NotificationItem({
  notification,
}: {
  notification: InboxNotification;
}) {
  const isUnread = notification.readAt === null;
  // A row can outlive its type, so an unknown one still gets an icon.
  const Icon = TYPE_ICON[notification.type as NotificationType] ?? Bell;
  const href = getHref(notification.data);

  const content = (
    <>
      <ItemMedia variant="tone">
        <Icon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle className={isUnread ? "font-semibold" : "font-medium"}>
          {notification.title}
        </ItemTitle>
        <ItemDescription>{notification.body}</ItemDescription>
        {/* The time moves on between the server's render and the browser's. */}
        <p
          className="text-muted-foreground/70 text-xs"
          suppressHydrationWarning
        >
          {formatDistanceToNow(new Date(notification.sentAt), {
            addSuffix: true,
          })}
        </p>
      </ItemContent>
      {isUnread && (
        <ItemActions className="self-start pt-1.5">
          <span className="bg-primary size-2 rounded-full" />
        </ItemActions>
      )}
    </>
  );

  if (href) {
    return (
      <Item size="sm" className="active:bg-muted/50 items-start" asChild>
        <Link href={href}>{content}</Link>
      </Item>
    );
  }

  return (
    <Item size="sm" className="items-start">
      {content}
    </Item>
  );
}
