import { z } from "zod";
import type { Db } from "@/lib/db";
import { runnerIds } from "@/domains/roles/reviewers";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string(), since: z.iso.datetime() });

const NAMED = 2;

// Who joined since `since` and is still going, first first. Leaving deletes the
// Attendee, so whoever left again isn't among them.
function joinedSince(db: Db, eventId: string, since: string) {
  return db.eventAttendee.findMany({
    where: { eventId, createdAt: { gte: new Date(since) } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { userId: true, user: { select: { name: true } } },
  });
}

export const eventRegistrations = defineNotification({
  type: "EVENT_REGISTRATIONS",
  group: "running",
  label: "New Registrations",
  description: "Get notified when people register for an event you run",
  data,
  snapshot: z.object({
    eventId: z.string(),
    eventTitle: z.string(),
    // The first to join, by name.
    joined: z.array(z.string()).min(1).max(NAMED),
    joinedCount: z.number().int().positive(),
    goingCount: z.number().int().positive(),
  }),
  // A runner who joined is still told of the others, so only one whose own
  // joining is all there is to say is left out. The trigger names no actor.
  async recipients(db, { data: { eventId, since } }) {
    const runners = await runnerIds(db, eventId);
    const joined = await joinedSince(db, eventId, since);
    return joined.length === 1
      ? runners.filter((id) => id !== joined[0]?.userId)
      : runners;
  },
  async snapshotFor(db, { eventId, since }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        title: true,
        isDraft: true,
        removedAt: true,
        series: { select: { removedAt: true } },
        cancelledAt: true,
      },
    });
    if (!event || !isPubliclyVisible(event) || event.cancelledAt) return null;

    const joined = await joinedSince(db, eventId, since);
    if (joined.length === 0) return null;

    return {
      eventId,
      eventTitle: event.title,
      joined: joined.slice(0, NAMED).map(({ user }) => user.name ?? "Someone"),
      joinedCount: joined.length,
      goingCount: await db.eventAttendee.count({ where: { eventId } }),
    };
  },
  render: ({ eventId, eventTitle, joined, joinedCount, goingCount }) => {
    const [first, second] = joined;
    const who =
      joinedCount === 1
        ? first
        : joinedCount === 2
          ? `${first} and ${second}`
          : `${first} and ${joinedCount - 1} others`;
    return {
      title: eventTitle,
      body: `${who} registered · ${goingCount} going`,
      url: `/events/${eventId}`,
    };
  },
  channels: ["PUSH"],
  pushDefault: false,
  batch: "window",
});
