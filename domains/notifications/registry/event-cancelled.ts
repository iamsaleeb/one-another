import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string() });

export const eventCancelled = defineNotification({
  type: "EVENT_CANCELLED",
  group: "your-events",
  label: "Event Cancellations",
  description: "Get notified when an event you're attending is cancelled",
  data,
  snapshot: data.extend({ eventTitle: z.string() }),
  recipients: (db, { data: { eventId } }) => audienceIds(db, eventId),
  async snapshotFor(db, { eventId }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true },
    });
    return event ? { eventId, eventTitle: event.title } : null;
  },
  render: ({ eventId, eventTitle }) => ({
    title: "Event Cancelled",
    body: `${eventTitle} has been cancelled`,
    url: `/events/${eventId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
