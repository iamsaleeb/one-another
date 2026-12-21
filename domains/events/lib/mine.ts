import type { Prisma } from "@prisma/client";

// The user's Events: those they registered for, saved, or follow the Series of.
export function myEvents(userId: string) {
  return {
    OR: [
      { attendees: { some: { userId } } },
      { savedBy: { some: { userId } } },
      { series: { followers: { some: { userId } } } },
    ],
  } satisfies Prisma.EventWhereInput;
}
