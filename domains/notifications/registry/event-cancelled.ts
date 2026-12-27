import { z } from "zod";
import { audienceIds } from "@/domains/events/audience";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string() });

export const eventCancelled = defineNotification({
  type: "EVENT_CANCELLED",
  group: "your-events",
  label: "Event Cancellations",
  description:
    "Get notified when an event you're going to or saved is cancelled",
  data,
  snapshot: data.extend({
    eventTitle: z.string(),
    reason: z.string().nullable(),
  }),
  recipients: (db, { data: { eventId } }) => audienceIds(db, eventId),
  async snapshotFor(db, { eventId }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true, cancellationReason: true, isDraft: true },
    });
    // A draft's title and reason are private to its team. Unlike other types,
    // this one is still said of a removed Event: cancelling first is how its
    // Audience hears that it isn't happening.
    return event && !event.isDraft
      ? {
          eventId,
          eventTitle: event.title,
          reason: event.cancellationReason || null,
        }
      : null;
  },
  render: ({ eventId, eventTitle, reason }) => ({
    title: eventTitle,
    body: reason ? `Cancelled: ${reason}` : "Cancelled",
    url: `/events/${eventId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
