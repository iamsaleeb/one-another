import "server-only";

import type { GrantRole, Prisma } from "@prisma/client";
import type { Db } from "@/lib/db";
import { buildAbility } from "./lib/ability";
import { loadGrants } from "./lib/grants";
import {
  grantKey,
  onAnyOf,
  resourceColumn,
  type AccessResource,
  type ResourceIds,
} from "./lib/roles";
import { subjectOf } from "./lib/subject";

// Who may review a resource's Access requests, and what the resource is called
// when telling them.

// The role the user's own Grant gives on the resource, if they hold one.
export async function roleOn(
  db: Db,
  r: AccessResource,
  userId: string
): Promise<GrantRole | null> {
  const held = await db.grant.findUnique({
    where: grantKey(r, userId),
    select: { role: true },
  });
  return held?.role ?? null;
}

export async function resourceName(db: Db, r: AccessResource): Promise<string> {
  switch (r.type) {
    case "EVENT":
      return (
        (
          await db.event.findUnique({
            where: { id: r.id },
            select: { title: true },
          })
        )?.title ?? "an event"
      );
    case "SERIES":
      return (
        (
          await db.series.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "a series"
      );
    case "CHURCH":
      return (
        (
          await db.church.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "a church"
      );
    case "ORGANISER":
      return (
        (
          await db.organiser.findUnique({
            where: { id: r.id },
            select: { name: true },
          })
        )?.name ?? "an organiser"
      );
  }
}

// Everyone who may choose the resource's people, other than the requester:
// candidates hold a Grant on it or on the Series, Organiser or Church above
// it, and the Ability decides. Platform admins hear only when nobody else can
// review.
export async function reviewerIds(
  db: Db,
  r: AccessResource,
  requesterId: string
): Promise<string[]> {
  const subject = await subjectOf(db, r);
  if (!subject) return [];
  // The resource and those above it: a Grant on any of them may reach it.
  const chain = {
    ...(subject as Partial<ResourceIds>),
    ...resourceColumn(r),
  };

  const candidates = await db.user.findMany({
    where: {
      id: { not: requesterId },
      grants: { some: { OR: onAnyOf(chain) } },
    },
    select: { id: true },
  });
  const reviewers: string[] = [];
  for (const { id } of candidates) {
    if (buildAbility(await loadGrants(id)).can("manage_people", subject))
      reviewers.push(id);
  }
  if (reviewers.length > 0) return reviewers;

  const admins = await db.platformRoleAssignment.findMany({
    where: { role: "PLATFORM_ADMIN", userId: { not: requesterId } },
    select: { userId: true },
  });
  return admins.map((a) => a.userId);
}

// The first of these that finds any Grant: whose they are.
async function firstHolders(
  db: Db,
  tiers: Prisma.GrantWhereInput[]
): Promise<string[]> {
  for (const where of tiers) {
    const grants = await db.grant.findMany({
      where,
      select: { userId: true },
      distinct: ["userId"],
    });
    if (grants.length > 0) return grants.map((g) => g.userId);
  }
  return [];
}

// An Organiser's admins if there is one, then its Church's.
const adminTiers = ({
  organiserId,
  churchId,
}: {
  organiserId: string | null;
  churchId: string;
}): Prisma.GrantWhereInput[] => [
  ...(organiserId ? [{ organiserId, role: "ORGANISER_ADMIN" as const }] : []),
  { churchId, role: "CHURCH_ADMIN" },
];

// Who hears how an Event is going: everyone with a Grant on it or its Series.
// An Event with no such team falls to its Organiser's admins, then to its
// Church's.
export async function runnerIds(db: Db, eventId: string): Promise<string[]> {
  const event = await db.event.findUnique({
    where: { id: eventId },
    select: { seriesId: true, organiserId: true, churchId: true },
  });
  if (!event) return [];
  return firstHolders(db, [
    { OR: onAnyOf({ eventId, seriesId: event.seriesId }) },
    ...adminTiers(event),
  ]);
}

// Who answers for an Event or a Series: the same, but only those who may edit
// it, so never its Helpers.
export async function editorIds(
  db: Db,
  { type, id }: { type: "EVENT" | "SERIES"; id: string }
): Promise<string[]> {
  const host = { organiserId: true, churchId: true } as const;
  const found =
    type === "EVENT"
      ? await db.event.findUnique({
          where: { id },
          select: { ...host, seriesId: true },
        })
      : await db.series
          .findUnique({ where: { id }, select: host })
          .then((series) => series && { ...series, seriesId: id });
  if (!found) return [];
  return firstHolders(db, [
    {
      OR: onAnyOf({
        eventId: type === "EVENT" ? id : null,
        seriesId: found.seriesId,
      }),
      role: { notIn: ["EVENT_HELPER", "SERIES_HELPER"] },
    },
    ...adminTiers(found),
  ]);
}
