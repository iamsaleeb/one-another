import "server-only";

import { accessibleBy } from "@casl/prisma";
import type { Prisma, ResourceType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isPlatformAdmin, type AppAbility } from "@/domains/roles/lib/ability";
import { takesHelpersWhere } from "@/domains/events/lib/helpers-wanted";
import { listedSeries } from "@/domains/series/lib/visibility";
import { reviewHref } from "../lib/constants";
import { parseAskingKey } from "../lib/asking-key";
import { requesterName } from "../lib/labels";

// The pending Access requests waiting on a user: the Manage hub's Needs
// attention. Not cached across requests: the result depends on the user's
// current Grants.

const toReviewSelect = {
  id: true,
  resourceType: true,
  eventId: true,
  seriesId: true,
  churchId: true,
  organiserId: true,
  createdAt: true,
  requester: { select: { name: true, image: true } },
  event: { select: { title: true } },
  series: { select: { name: true } },
  church: { select: { name: true } },
  organiser: { select: { name: true } },
} satisfies Prisma.AccessRequestSelect;

type Row = Prisma.AccessRequestGetPayload<{ select: typeof toReviewSelect }>;

// Per level of the Role cascade: whether any rule lets the user review
// requests there, which of them, and the resource a request is on.
const LEVELS: Record<
  ResourceType,
  {
    reviewsAny: (ability: AppAbility) => boolean;
    reviewable: (ability: AppAbility) => Prisma.AccessRequestWhereInput;
    resource: (row: Row) => { id: string | null; name: string | undefined };
  }
> = {
  EVENT: {
    reviewsAny: (a) => a.can("manage_people", "Event"),
    reviewable: (a) => ({
      event: accessibleBy(a, "manage_people").ofType("Event"),
    }),
    resource: (r) => ({ id: r.eventId, name: r.event?.title }),
  },
  SERIES: {
    reviewsAny: (a) => a.can("manage_people", "Series"),
    reviewable: (a) => ({
      series: accessibleBy(a, "manage_people").ofType("Series"),
    }),
    resource: (r) => ({ id: r.seriesId, name: r.series?.name }),
  },
  CHURCH: {
    reviewsAny: (a) => a.can("manage_people", "Church"),
    reviewable: (a) => ({
      church: accessibleBy(a, "manage_people").ofType("Church"),
    }),
    resource: (r) => ({ id: r.churchId, name: r.church?.name }),
  },
  ORGANISER: {
    reviewsAny: (a) => a.can("manage_people", "Organiser"),
    reviewable: (a) => ({
      organiser: accessibleBy(a, "manage_people").ofType("Organiser"),
    }),
    resource: (r) => ({ id: r.organiserId, name: r.organiser?.name }),
  },
};

// A request on an Event that no longer takes Helpers (happened or
// cancelled), on a cancelled Series, or on anything removed, waits on nobody.
function stillMatters(): Prisma.AccessRequestWhereInput {
  return {
    AND: [
      { OR: [{ eventId: null }, { event: takesHelpersWhere() }] },
      { OR: [{ seriesId: null }, { series: listedSeries }] },
    ],
  };
}

// Which requests wait on the user, or null when none can.
//
// A platform admin may review anything, but is asked only when nobody else
// can (see reviewerIds in domains/roles/reviewers.ts); they are shown just the
// requests they were asked about, so the hub agrees with their notifications.
//
// Anyone else sees what their Grants let them review. Each level is sent only
// when some rule allows it: with no rule, accessibleBy gives `{ OR: [] }`,
// which Prisma renders inside this OR as `1=0 AND ...` and so drops the other
// levels.
async function toReviewWhere(
  userId: string,
  ability: AppAbility
): Promise<Prisma.AccessRequestWhereInput | null> {
  let mine: Prisma.AccessRequestWhereInput[];
  if (isPlatformAdmin(ability)) {
    const asked = await prisma.notification.findMany({
      where: { userId, type: "ROLE_REQUEST_RECEIVED" },
      select: { trigger: { select: { key: true } } },
    });
    // The asking itself: a request asked again later is a new one.
    mine = asked.flatMap(({ trigger }) => {
      const asking = parseAskingKey(trigger.key);
      return asking ? [asking] : [];
    });
  } else {
    mine = (Object.keys(LEVELS) as ResourceType[])
      .filter((type) => LEVELS[type].reviewsAny(ability))
      .map((type) => LEVELS[type].reviewable(ability));
  }
  if (mine.length === 0) return null;
  return {
    status: "PENDING",
    requesterId: { not: userId },
    AND: [stillMatters(), { OR: mine }],
  };
}

export interface RequestToReview {
  id: string;
  // The request's own review screen.
  href: string;
  requester: { name: string; image: string | null };
  // What they asked to help with.
  resourceName: string;
  createdAt: Date;
}

// Null for a row whose resource did not load, which the schema rules out.
export function toRequestToReview(row: Row): RequestToReview | null {
  const { id, name } = LEVELS[row.resourceType].resource(row);
  if (!id || name === undefined) return null;
  return {
    id: row.id,
    href: reviewHref(row.resourceType, id, row.id),
    requester: {
      name: requesterName(row.requester.name),
      image: row.requester.image,
    },
    resourceName: name,
    createdAt: row.createdAt,
  };
}

// How many the hub lists before saying how many more wait.
export const TO_REVIEW_SHOWN = 10;

// The longest waiting first.
export async function getRequestsToReview(
  userId: string,
  ability: AppAbility
): Promise<RequestToReview[]> {
  const where = await toReviewWhere(userId, ability);
  if (!where) return [];
  const rows = await prisma.accessRequest.findMany({
    where,
    select: toReviewSelect,
    orderBy: { createdAt: "asc" },
    take: TO_REVIEW_SHOWN,
  });
  return rows.flatMap((row) => {
    const request = toRequestToReview(row);
    return request ? [request] : [];
  });
}

export async function countRequestsToReview(
  userId: string,
  ability: AppAbility
): Promise<number> {
  const where = await toReviewWhere(userId, ability);
  if (!where) return 0;
  return prisma.accessRequest.count({ where });
}
