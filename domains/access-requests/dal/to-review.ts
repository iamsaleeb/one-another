import "server-only";

import { accessibleBy } from "@casl/prisma";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { MANAGE_HELPERS, reviewHref } from "../lib/constants";

// Pending Access requests the user may approve or deny: those on a resource
// whose Helpers they may manage, other than their own. Not cached across
// requests: the result depends on the user's current Grants.
//
// Each branch is sent only when some rule allows it: with no rule,
// accessibleBy gives `{ OR: [] }`, which Prisma renders inside this OR as
// `1=0 AND ...` and so drops the other branches. Null when no branch is left.
function toReviewWhere(
  userId: string,
  ability: AppAbility
): Prisma.AccessRequestWhereInput | null {
  const branches: Prisma.AccessRequestWhereInput[] = [];
  if (ability.can(MANAGE_HELPERS.EVENT, "Event"))
    branches.push({
      event: accessibleBy(ability, MANAGE_HELPERS.EVENT).ofType("Event"),
    });
  if (ability.can(MANAGE_HELPERS.SERIES, "Series"))
    branches.push({
      series: accessibleBy(ability, MANAGE_HELPERS.SERIES).ofType("Series"),
    });
  if (ability.can(MANAGE_HELPERS.CHURCH, "Church"))
    branches.push({
      church: accessibleBy(ability, MANAGE_HELPERS.CHURCH).ofType("Church"),
    });
  if (ability.can(MANAGE_HELPERS.ORGANISER, "Organiser"))
    branches.push({
      organiser: accessibleBy(ability, MANAGE_HELPERS.ORGANISER).ofType(
        "Organiser"
      ),
    });
  if (branches.length === 0) return null;
  return {
    status: "PENDING",
    requesterId: { not: userId },
    OR: branches,
  };
}

const named = { select: { name: true } } as const;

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
  series: named,
  church: named,
  organiser: named,
} satisfies Prisma.AccessRequestSelect;

type Row = Prisma.AccessRequestGetPayload<{ select: typeof toReviewSelect }>;

export interface RequestToReview {
  id: string;
  // The request's own review screen.
  href: string;
  requester: { name: string | null; image: string | null };
  // What they asked to help with.
  resourceName: string;
  createdAt: Date;
}

export function toRequestToReview(row: Row): RequestToReview {
  const resource = {
    EVENT: { id: row.eventId, name: row.event?.title },
    SERIES: { id: row.seriesId, name: row.series?.name },
    CHURCH: { id: row.churchId, name: row.church?.name },
    ORGANISER: { id: row.organiserId, name: row.organiser?.name },
  }[row.resourceType];
  return {
    id: row.id,
    href: reviewHref(row.resourceType, resource.id ?? "", row.id),
    requester: row.requester,
    resourceName: resource.name ?? "",
    createdAt: row.createdAt,
  };
}

// Oldest first: the longest waiting comes first.
export async function getRequestsToReview(
  userId: string,
  ability: AppAbility
): Promise<RequestToReview[]> {
  const where = toReviewWhere(userId, ability);
  if (!where) return [];
  const rows = await prisma.accessRequest.findMany({
    where,
    select: toReviewSelect,
    orderBy: { createdAt: "asc" },
  });
  return rows.map(toRequestToReview);
}

export async function countRequestsToReview(
  userId: string,
  ability: AppAbility
): Promise<number> {
  const where = toReviewWhere(userId, ability);
  if (!where) return 0;
  return prisma.accessRequest.count({ where });
}
