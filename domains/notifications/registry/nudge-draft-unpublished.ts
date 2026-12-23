import { z } from "zod";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string() });

export const nudgeDraftUnpublished = defineNotification({
  type: "NUDGE_DRAFT_UNPUBLISHED",
  group: "running",
  label: "Unpublished Drafts",
  description: "Get reminded about an event you left as a draft",
  data,
  snapshot: z.object({ eventId: z.string(), eventTitle: z.string() }),
  async recipients(db, { data: { eventId } }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { isDraft: true, createdById: true },
    });
    return event?.isDraft && event.createdById ? [event.createdById] : [];
  },
  async snapshotFor(db, { eventId }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true },
    });
    // A draft may not have a title yet.
    return event
      ? { eventId, eventTitle: event.title || "Untitled event" }
      : null;
  },
  render: ({ eventId, eventTitle }) => ({
    title: eventTitle,
    body: "Still a draft · publish it when you're ready",
    url: `/events/${eventId}/edit`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
  batch: "debounce",
});
