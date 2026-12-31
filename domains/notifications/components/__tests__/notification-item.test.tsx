import { render } from "@testing-library/react";
import type { NotificationType } from "@prisma/client";
import { NotificationItem } from "@/domains/notifications/components/notification-item";

const ICONS = {
  EVENT_REMINDER: "bell",
  NEW_SERIES_SESSION: "repeat",
  EVENT_CANCELLED: "calendar-x",
  EVENT_CHANGED: "calendar-clock",
  EVENT_BACK_ON: "calendar-check",
  SERIES_CANCELLED: "calendar-x",
  SERIES_BACK_ON: "calendar-check",
  CHURCH_NEW_EVENTS: "calendar-plus",
  EVENT_REGISTRATIONS: "users",
  ROLE_REQUEST_RECEIVED: "user-plus",
  ROLE_REQUEST_OUTCOME: "user-check",
  ROLE_GRANTED: "shield-check",
  ROLE_REMOVED: "shield-minus",
  NUDGE_SAVED_NOT_JOINED: "bookmark",
  NUDGE_DRAFT_UNPUBLISHED: "file-pen",
  NUDGE_REQUESTS_WAITING: "hourglass",
  NUDGE_GET_STARTED: "church",
  CONTENT_REMOVED: "ban",
  CONTENT_REPORTED: "flag",
} satisfies Record<NotificationType, string>;

it.each(Object.entries(ICONS))("gives %s its own icon", (type, icon) => {
  const { container } = render(
    <NotificationItem
      notification={{
        id: "n1",
        type: type,
        title: "Title",
        body: "Body",
        data: {},
        readAt: null,
        sentAt: new Date().toISOString(),
      }}
    />
  );

  expect(container.querySelector("svg")).toHaveClass(`lucide-${icon}`);
});
