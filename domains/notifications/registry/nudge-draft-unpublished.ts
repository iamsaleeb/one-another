import { z } from "zod";
import { isRemoved } from "@/domains/events/lib/visibility";
import { buildAbility, eventSubject } from "@/domains/roles/lib/ability";
import { loadGrants } from "@/domains/roles/lib/grants";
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
      select: {
        id: true,
        churchId: true,
        organiserId: true,
        seriesId: true,
        isDraft: true,
        cancelledAt: true,
        createdById: true,
        removedAt: true,
        series: { select: { removedAt: true } },
      },
    });
    if (!event?.isDraft || event.cancelledAt || !event.createdById) return [];
    // Its Series was removed, and nobody can edit it until that is undone.
    if (isRemoved(event)) return [];
    // A creator who has since lost access would get a link they can't open.
    const ability = buildAbility(await loadGrants(event.createdById));
    return ability.can("update", eventSubject(event))
      ? [event.createdById]
      : [];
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
