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
