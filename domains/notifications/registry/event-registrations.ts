import { z } from "zod";
import { runnerIds } from "@/domains/roles/reviewers";
import { defineNotification } from "./define";

const data = z.object({ eventId: z.string(), since: z.iso.datetime() });

const NAMED = 2;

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
  recipients: (db, { data: { eventId } }) => runnerIds(db, eventId),
  async snapshotFor(db, { eventId, since }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true },
    });
    if (!event) return null;

    // Leaving deletes the Attendee, so whoever left again isn't counted.
    const joinedSince = { eventId, createdAt: { gte: new Date(since) } };
    const joinedCount = await db.eventAttendee.count({ where: joinedSince });
    if (joinedCount === 0) return null;
    const first = await db.eventAttendee.findMany({
      where: joinedSince,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: NAMED,
      select: { user: { select: { name: true } } },
    });

    return {
      eventId,
      eventTitle: event.title,
      joined: first.map(({ user }) => user.name ?? "Someone"),
      joinedCount,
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
