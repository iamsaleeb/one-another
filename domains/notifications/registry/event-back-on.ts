import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { formatInZone } from "@/lib/datetime";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string() });

export const eventBackOn = defineNotification({
  type: "EVENT_BACK_ON",
  group: "your-events",
  label: "Events Back On",
  description:
    "Get notified when a cancelled event you're going to or saved is back on",
  data,
  snapshot: data.extend({
    eventTitle: z.string(),
    datetime: z.iso.datetime().nullable(),
    timezone: z.string().nullable(),
  }),
  recipients: (db, { data: { eventId } }) => audienceIds(db, eventId),
  async snapshotFor(db, { eventId }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        title: true,
        isDraft: true,
        removedAt: true,
        series: { select: { removedAt: true } },
        cancelledAt: true,
        datetime: true,
        timezone: true,
      },
    });
    return event && isPubliclyVisible(event) && !event.cancelledAt
      ? {
          eventId,
          eventTitle: event.title,
          datetime: event.datetime?.toISOString() ?? null,
          timezone: event.timezone,
        }
      : null;
  },
  render: ({ eventId, eventTitle, datetime, timezone }) => ({
    title: eventTitle,
    body: datetime
      ? `Back on · ${formatInZone(new Date(datetime), timezone)}`
      : "Back on",
    url: `/events/${eventId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
