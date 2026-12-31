import "server-only";

import type { Db } from "@/lib/db";

// Who hears about an Event (see Audience in GLOSSARY.md): its Attendees, those
// who saved it, and the followers of its Series. With `userId`, just whether
// that user does.
export async function audienceIds(
  db: Db,
  eventId: string,
  userId?: string
): Promise<string[]> {
  const users = await db.user.findMany({
    where: {
      ...(userId ? { id: userId } : {}),
      OR: [
        { eventAttendances: { some: { eventId } } },
        { savedEvents: { some: { eventId } } },
        {
          seriesFollows: {
            some: { series: { events: { some: { id: eventId } } } },
          },
        },
      ],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

// Who hears about a whole Series: its followers, and the Attendees and savers
// of these sessions of it. Each user once.
export async function seriesAudienceIds(
  db: Db,
  { seriesId, sessionIds }: { seriesId: string; sessionIds: string[] }
): Promise<string[]> {
  const inSessions = { some: { eventId: { in: sessionIds } } };
  const users = await db.user.findMany({
    where: {
      OR: [
        { seriesFollows: { some: { seriesId } } },
        { eventAttendances: inSessions },
        { savedEvents: inSessions },
      ],
    },
    select: { id: true },
  });
  return users.map((u) => u.id);
}
