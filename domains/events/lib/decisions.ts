import { eventSubject, type AppAbility } from "@/domains/roles/lib/ability";
import { hasEnded, hasHappened } from "./timing";
import {
  isPubliclyVisible,
  isRemoved,
  type RemovableEvent,
} from "./visibility";

// What a viewer may do with an Event, decided once for every page that shows
// it. These choose what the pages offer; the Event lifecycle checks again,
// under a lock, whatever is then asked for.
export interface EventDecisions {
  mayOpen: boolean;
  // Whether its link opens for whoever gets it, so not about the viewer.
  mayShare: boolean;
  mayEdit: boolean;
  mayDelete: boolean;
  mayCancel: boolean;
  mayUncancel: boolean;
  // These five don't look at what the viewer has done, which changes on the
  // screen before the server answers: mayLeave is "may, if registered". Nor
  // do they ask for a sign-in; that comes with the tap.
  mayJoin: boolean;
  mayLeave: boolean;
  maySave: boolean;
  mayUnsave: boolean;
  // Save every session of its Series, from this one.
  mayFollowSeries: boolean;
  mayManagePeople: boolean;
  // Who is coming, and their answers.
  mayViewResponses: boolean;
}

export type DecidedEvent = Parameters<typeof eventSubject>[0] &
  RemovableEvent & {
    datetime: Date | null;
    endDatetime: Date | null;
    cancelledAt: Date | null;
    requiresRegistration: boolean;
    series: { removedAt: Date | null; cancelledAt: Date | null } | null;
  };

export function eventDecisions(
  event: DecidedEvent,
  ability: AppAbility,
  now = new Date()
): EventDecisions {
  const subject = eventSubject(event);
  const isPublic = isPubliclyVisible(event);
  const removed = isRemoved(event);
  const cancelled = event.cancelledAt !== null;
  const ended = hasEnded(event, now);
  // An Event that has happened is read-only.
  const changeable = !removed && !hasHappened(event, now);

  const takesPeople = isPublic && !cancelled && !ended;
  // A cancelled Event can't be joined or saved, but nobody is held to it.
  const letsGo = isPublic && (cancelled || !ended);

  return {
    mayShare: isPublic,
    mayOpen: isPublic || ability.can("update", subject),
    // Nobody would be told of a session changed while its Series is cancelled.
    mayEdit:
      changeable &&
      (event.isDraft || !event.series?.cancelledAt) &&
      ability.can("update", subject),
    // Only a draft is deleted; a published Event is cancelled instead.
    mayDelete: !removed && event.isDraft && ability.can("delete", subject),
    mayCancel:
      changeable &&
      !event.isDraft &&
      !cancelled &&
      ability.can("cancel", subject),
    // A session of a cancelled Series comes back only with it.
    mayUncancel:
      changeable &&
      cancelled &&
      !event.series?.cancelledAt &&
      ability.can("cancel", subject),
    mayJoin: takesPeople && event.requiresRegistration,
    mayLeave: letsGo && event.requiresRegistration,
    maySave: takesPeople,
    mayUnsave: letsGo,
    // A Live session carries on when its Series is cancelled, but the Series
    // takes nobody new.
    mayFollowSeries:
      takesPeople && event.series !== null && !event.series.cancelledAt,
    mayManagePeople: !removed && ability.can("manage_people", subject),
    mayViewResponses: !removed && ability.can("view_attendees", subject),
  };
}
