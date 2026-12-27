import { z } from "zod";
import { formatInZone } from "@/lib/datetime";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({
  eventId: z.string(),
  eventDatetime: z.iso.datetime(),
});

export const nudgeSavedNotJoined = defineNotification({
  type: "NUDGE_SAVED_NOT_JOINED",
  group: "your-events",
  label: "Saved Event Reminders",
  description:
    "Get reminded the day before an event you saved but haven't registered for",
  data,
  snapshot: data.extend({
    eventTitle: z.string(),
    timezone: z.string().nullable(),
  }),
  async recipients(db, { data: { eventId, eventDatetime } }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        isDraft: true,
        removedAt: true,
        series: { select: { removedAt: true } },
        cancelledAt: true,
        datetime: true,
        requiresRegistration: true,
        capacity: true,
        _count: { select: { attendees: true } },
      },
    });
    // A trigger for a start the Event no longer has says nothing.
    if (
      !event ||
      !isPubliclyVisible(event) ||
      event.cancelledAt ||
      !event.requiresRegistration ||
      event.datetime?.getTime() !== Date.parse(eventDatetime) ||
      // A full Event has no place to offer.
      (event.capacity !== null && event._count.attendees >= event.capacity)
    )
      return [];

    const saved = await db.savedEvent.findMany({
      where: { eventId, user: { eventAttendances: { none: { eventId } } } },
      select: { userId: true },
    });
    return saved.map((s) => s.userId);
  },
  async snapshotFor(db, { eventId, eventDatetime }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true, timezone: true },
    });
    return event
      ? {
          eventId,
          eventTitle: event.title,
          eventDatetime,
          timezone: event.timezone,
        }
      : null;
  },
  render: ({ eventId, eventTitle, eventDatetime, timezone }) => {
    // It goes out a day before the start, so only the time needs saying.
    const [, time] = formatInZone(new Date(eventDatetime), timezone).split(
      ", "
    );
    return {
      title: eventTitle,
      body: `Tomorrow, ${time} · are you going?`,
      url: `/events/${eventId}`,
    };
  },
  channels: ["PUSH"],
  pushDefault: true,
  stillRelevant: ({ eventDatetime }, now) => new Date(eventDatetime) > now,
});
