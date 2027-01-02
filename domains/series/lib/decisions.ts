import type { Series } from "@prisma/client";
import {
  newEventSubject,
  seriesSubject,
  type AppAbility,
} from "@/domains/roles/lib/ability";
import { isListed } from "./visibility";

// What a viewer may do with a Series, decided once for every page that shows
// it. These choose what the pages offer; the Series lifecycle checks again,
// under a lock, whatever is then asked for.
export interface SeriesDecisions {
  mayOpen: boolean;
  // Whether its link opens for whoever gets it, so not about the viewer.
  mayShare: boolean;
  mayEdit: boolean;
  mayDelete: boolean;
  mayCancel: boolean;
  mayUncancel: boolean;
  mayAddSession: boolean;
  mayManagePeople: boolean;
  // These two don't look at what the viewer has done: mayUnfollow is "may, if
  // following". Nor do they ask for a sign-in; that comes with the tap.
  mayFollow: boolean;
  mayUnfollow: boolean;
  // Whether it takes requests to help at all, whoever is looking.
  takesHelpers: boolean;
}

type SeriesState = Pick<
  Series,
  "id" | "churchId" | "organiserId" | "removedAt" | "cancelledAt"
>;

export type DecidedSeries = SeriesState & {
  // Every session ever published.
  _count: { events: number };
};

// Apart from the rest, for pages that load less of the Series. A removed one
// (see Removed in GLOSSARY.md) opens only for those who edit it.
export function mayOpenSeries(
  series: Omit<SeriesState, "cancelledAt">,
  ability: AppAbility
): boolean {
  return !series.removedAt || ability.can("update", seriesSubject(series));
}

// Apart from the rest, like mayOpenSeries.
export function mayAddSession(
  series: SeriesState,
  ability: AppAbility
): boolean {
  return (
    isListed(series) &&
    ability.can(
      "create",
      newEventSubject({
        churchId: series.churchId,
        organiserId: series.organiserId,
        seriesId: series.id,
      })
    )
  );
}

export function seriesDecisions(
  series: DecidedSeries,
  ability: AppAbility
): SeriesDecisions {
  const subject = seriesSubject(series);
  // Those who run a removed Series may read it and why, and do nothing more.
  const removed = series.removedAt !== null;
  const cancelled = series.cancelledAt !== null;
  const listed = isListed(series);
  const hasSessions = series._count.events > 0;

  return {
    mayOpen: mayOpenSeries(series, ability),
    mayShare: !removed,
    mayEdit: listed && ability.can("update", subject),
    // With published sessions it is cancelled, without any it is deleted.
    mayDelete: !removed && !hasSessions && ability.can("delete", subject),
    mayCancel: listed && hasSessions && ability.can("cancel", subject),
    mayUncancel: !removed && cancelled && ability.can("cancel", subject),
    mayAddSession: mayAddSession(series, ability),
    mayManagePeople: !removed && ability.can("manage_people", subject),
    mayFollow: listed,
    // Nobody new can follow a cancelled one, but whoever does may let go of it.
    mayUnfollow: !removed,
    takesHelpers: listed,
  };
}
