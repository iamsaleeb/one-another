import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { formatInZone } from "@/lib/datetime";
import { defineNotification } from "./define";

// What a change to is worth telling, as it stood before the first save of the
// batch window.
const before = z.object({
  datetime: z.iso.datetime().nullable(),
  endDatetime: z.iso.datetime().nullable(),
  timezone: z.string().nullable(),
  location: z.string().nullable(),
});

const data = z.object({ eventId: z.string(), before });

export const eventChanged = defineNotification({
  type: "EVENT_CHANGED",
  group: "your-events",
  label: "Event Changes",
  description:
    "Get notified when an event you're attending changes time or place",
  data,
  // The new values of what changed; null for what didn't.
  snapshot: z.object({
    eventId: z.string(),
    eventTitle: z.string(),
    time: z
      .object({ datetime: z.iso.datetime(), timezone: z.string().nullable() })
      .nullable(),
    location: z.string().nullable(),
  }),
  recipients: (db, { data: { eventId } }) => audienceIds(db, eventId),
  async snapshotFor(db, { eventId, before }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        title: true,
        isDraft: true,
        cancelledAt: true,
        datetime: true,
        endDatetime: true,
        timezone: true,
        location: true,
      },
    });
    if (!event || event.isDraft || event.cancelledAt) return null;

    const datetime = event.datetime?.toISOString() ?? null;
    const timeChanged =
      datetime !== before.datetime ||
      (event.endDatetime?.toISOString() ?? null) !== before.endDatetime ||
      event.timezone !== before.timezone;
    const time =
      timeChanged && datetime ? { datetime, timezone: event.timezone } : null;
    const location =
      event.location !== before.location ? event.location || null : null;
    return time || location
      ? { eventId, eventTitle: event.title, time, location }
      : null;
  },
  render: ({ eventId, eventTitle, time, location }) => {
    const start = time
      ? ` ${formatInZone(new Date(time.datetime), time.timezone)}`
      : "";
    return {
      title: eventTitle,
      body: `Now${start}${location ? ` at ${location}` : ""}`,
      url: `/events/${eventId}`,
    };
  },
  channels: ["PUSH"],
  pushDefault: true,
  batch: "debounce",
});
