import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { formatInZone } from "@/lib/datetime";
import { DEFAULT_HOURS_BEFORE_EVENT, hoursFrom } from "../reminder-hours";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({
  eventId: z.string(),
  hours: z.number(),
  eventDatetime: z.iso.datetime(),
});

export const eventReminder = defineNotification({
  type: "EVENT_REMINDER",
  group: "your-events",
  label: "Event Reminders",
  description: "Get notified before an event you're going to or saved starts",
  data,
  snapshot: data.extend({
    eventTitle: z.string(),
    timezone: z.string().nullable(),
    location: z.string().nullable(),
  }),
  async recipients(db, { data: { eventId, hours, eventDatetime } }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        isDraft: true,
        removedAt: true,
        series: { select: { removedAt: true } },
        cancelledAt: true,
        datetime: true,
      },
    });
    // A trigger for a start the Event no longer has says nothing.
    if (
      !event ||
      !isPubliclyVisible(event) ||
      event.cancelledAt ||
      event.datetime?.getTime() !== Date.parse(eventDatetime)
    )
      return [];

    const audience = await audienceIds(db, eventId);
    const prefs = await db.notificationPreference.findMany({
      where: { userId: { in: audience }, type: "EVENT_REMINDER" },
      select: { userId: true, config: true },
    });
    const chosen = new Map(prefs.map((p) => [p.userId, hoursFrom(p.config)]));
    return audience.filter(
      (id) => (chosen.get(id) ?? DEFAULT_HOURS_BEFORE_EVENT) === hours
    );
  },
  async snapshotFor(db, { eventId, hours, eventDatetime }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true, timezone: true, location: true },
    });
    return event
      ? {
          eventId,
          eventTitle: event.title,
          eventDatetime,
          hours,
          timezone: event.timezone,
          location: event.location || null,
        }
      : null;
  },
  render: ({
    eventId,
    eventTitle,
    eventDatetime,
    timezone,
    location,
    hours,
  }) => {
    const offset = hours === 1 ? "1 hour" : `${hours} hours`;
    const start = formatInZone(new Date(eventDatetime), timezone);
    return {
      title: eventTitle,
      body: `Starts in ${offset} · ${start}${location ? ` at ${location}` : ""}`,
      url: `/events/${eventId}`,
    };
  },
  channels: ["PUSH"],
  pushDefault: true,
  stillRelevant: ({ eventDatetime }, now) => new Date(eventDatetime) > now,
  preferenceConfig: {
    hoursBeforeEvent: {
      label: "How far in advance",
      options: [1, 2, 4, 24],
      optionLabels: {
        1: "1 hour before",
        2: "2 hours before",
        4: "4 hours before",
        24: "1 day before",
      },
      default: DEFAULT_HOURS_BEFORE_EVENT,
    },
  },
});
