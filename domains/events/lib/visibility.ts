import type { Prisma } from "@prisma/client";

// Public visibility is a fact about the Event, the same for every viewer, so
// it stays outside the Ability and public reads can share one cache entry.
// Who may see a draft is an Ability question: `can("update", event)`.

export interface RemovableEvent {
  removedAt: Date | null;
  series: { removedAt: Date | null } | null;
}

// Taken down by a platform admin, itself or with its Series (see Removed in
// GLOSSARY.md). A session keeps no mark of its own when its Series is removed,
// so restoring the Series can't bring back one removed for itself.
export function isRemoved(event: RemovableEvent): boolean {
  return !!event.removedAt || !!event.series?.removedAt;
}

// Refuses a change to removed content by those who run it.
export const REMOVED = "This has been removed by 1Another.";

// Not removed, as a database filter. Sets neither OR nor AND: callers put
// their own beside it.
export const notRemoved = {
  removedAt: null,
  NOT: { series: { is: { removedAt: { not: null } } } },
} satisfies Prisma.EventWhereInput;

export const publicEvent = {
  isDraft: false,
  ...notRemoved,
} satisfies Prisma.EventWhereInput;

// What public lists show: public Events that have not ended yet, so a Live
// Event stays listed until it is over.
export function upcomingPublicEvents() {
  return {
    endDatetime: { gt: new Date() },
    ...publicEvent,
  } satisfies Prisma.EventWhereInput;
}

export function isPubliclyVisible(
  event: RemovableEvent & { isDraft: boolean }
): boolean {
  return !event.isDraft && !isRemoved(event);
}
