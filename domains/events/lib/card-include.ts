import type { Prisma } from "@prisma/client";

// What an Event card shows beyond the Event's own columns: who hosts it (see
// Hosted by in GLOSSARY.md).
export const EVENT_CARD_INCLUDE = {
  church: { select: { name: true } },
  organiser: { select: { name: true } },
} as const satisfies Prisma.EventInclude;
