import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { DEFAULT_HOURS_BEFORE_EVENT, hoursFrom } from "../reminder-hours";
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
  description: "Get notified before events you're attending start",
  data,
  snapshot: data.extend({ eventTitle: z.string() }),
  async recipients(db, { data: { eventId, hours, eventDatetime } }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { isDraft: true, cancelledAt: true, datetime: true },
    });
    // A trigger for a start the Event no longer has says nothing.
    if (
      !event ||
      event.isDraft ||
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
      select: { title: true },
    });
    return event
      ? { eventId, eventTitle: event.title, eventDatetime, hours }
      : null;
  },
  render: ({ eventId, eventTitle, hours }) => ({
    title: "Event Reminder",
    body: `${eventTitle} starts in ${hours === 1 ? "1 hour" : `${hours} hours`}`,
    url: `/events/${eventId}`,
  }),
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
