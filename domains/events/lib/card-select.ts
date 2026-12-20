import type { Prisma } from "@prisma/client";

// What an Event card shows, and no more: the rest of the row, such as its
// description and Category details, would be sent to the browser unused.
export const EVENT_CARD_SELECT = {
  id: true,
  datetime: true,
  endDatetime: true,
  title: true,
  category: true,
  cancelledAt: true,
  isDraft: true,
  photoUrl: true,
  // Who hosts it (see Hosted by in GLOSSARY.md).
  church: { select: { name: true } },
  organiser: { select: { name: true } },
} as const satisfies Prisma.EventSelect;
