import type { Prisma } from "@prisma/client";

// A Series is public from its creation, unless it was removed (see Removed in
// GLOSSARY.md). Like an Event's, this is the same for every viewer.
export const publicSeries = {
  removedAt: null,
} satisfies Prisma.SeriesWhereInput;
