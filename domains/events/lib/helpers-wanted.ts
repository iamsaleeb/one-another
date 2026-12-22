import type { Prisma } from "@prisma/client";
import { hasHappened, notHappened } from "./timing";

// Whether an Event takes Helpers: published (a draft is only for its
// editors), not yet happened (so still editable) and not cancelled. Access
// requests on any other Event are closed to new askers and left out of what
// reviewers are shown.
interface HelpedEvent {
  isDraft: boolean;
  datetime: Date | null;
  cancelledAt: Date | null;
}

export function takesHelpers(event: HelpedEvent, now = new Date()): boolean {
  return (
    !event.isDraft && !hasHappened(event, now) && event.cancelledAt === null
  );
}

// The same, as a database filter.
export function takesHelpersWhere(now = new Date()) {
  return {
    AND: [{ isDraft: false }, notHappened(now), { cancelledAt: null }],
  } satisfies Prisma.EventWhereInput;
}
