import "server-only";

import { prisma } from "@/lib/db";
import type { StoredRegistration } from "./rules";

// The user's whole Registration, or null when they aren't an Attendee. Not
// cached: it holds personal details, and must be what the last save left.
export async function getMyRegistration(
  eventId: string,
  userId: string
): Promise<StoredRegistration | null> {
  const attendee = await prisma.eventAttendee.findUnique({
    where: { eventId_userId: { eventId, userId } },
    select: {
      phone: true,
      notes: true,
      selectedDays: true,
      responses: { select: { questionId: true, answer: true, fileUrl: true } },
    },
  });
  if (!attendee) return null;

  const { responses, ...details } = attendee;
  return {
    ...details,
    responses: Object.fromEntries(
      responses.map(({ questionId, ...answer }) => [questionId, answer])
    ),
  };
}
