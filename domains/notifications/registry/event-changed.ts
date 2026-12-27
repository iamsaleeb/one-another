import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { formatInZone } from "@/lib/datetime";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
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
    "Get notified when an event you're going to or saved changes time or place",
  data,
  // The new values of what changed; null for what didn't. `time` is the start,
  // or the end when `ends` says only that moved.
  snapshot: z.object({
    eventId: z.string(),
    eventTitle: z.string(),
    time: z
      .object({
        datetime: z.iso.datetime(),
        timezone: z.string().nullable(),
        ends: z.boolean(),
      })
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
        removedAt: true,
        series: { select: { removedAt: true } },
        cancelledAt: true,
        datetime: true,
        endDatetime: true,
        timezone: true,
        location: true,
      },
    });
    if (!event || !isPubliclyVisible(event) || event.cancelledAt) return null;

    const datetime = event.datetime?.toISOString() ?? null;
    const end = event.endDatetime?.toISOString() ?? null;
    const startChanged =
      datetime !== before.datetime || event.timezone !== before.timezone;
    // A removed end has no new value to give, so it says nothing.
    const moved = startChanged
      ? datetime
      : end !== before.endDatetime
        ? end
        : null;
    const time = moved
      ? { datetime: moved, timezone: event.timezone, ends: !startChanged }
      : null;
    // A location cleared to nothing is left unsaid on purpose.
    const location =
      event.location !== before.location ? event.location || null : null;
    return time || location
      ? { eventId, eventTitle: event.title, time, location }
      : null;
  },
  render: ({ eventId, eventTitle, time, location }) => {
    const when = time
      ? `${time.ends ? " ends" : ""} ${formatInZone(new Date(time.datetime), time.timezone)}`
      : "";
    return {
      title: eventTitle,
      body: `Now${when}${location ? ` at ${location}` : ""}`,
      url: `/events/${eventId}`,
    };
  },
  channels: ["PUSH"],
  pushDefault: true,
  batch: "debounce",
});
