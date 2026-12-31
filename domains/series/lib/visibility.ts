import type { Prisma } from "@prisma/client";

// A Series is public from its creation, unless it was removed (see Removed in
// GLOSSARY.md). Like an Event's, this is the same for every viewer.
export const notRemovedSeries = {
  removedAt: null,
} satisfies Prisma.SeriesWhereInput;

// What public lists show. A cancelled Series keeps its page, for whoever has
// its link, but is no longer offered to anyone.
export const listedSeries = {
  ...notRemovedSeries,
  cancelledAt: null,
} satisfies Prisma.SeriesWhereInput;

// Refuses a change that a cancelled Series doesn't take.
export const SERIES_CANCELLED = "This series has been cancelled.";
