import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { EVENT_CARD_INCLUDE } from "@/domains/events/lib/card-include";
import { myEvents } from "@/domains/events/lib/mine";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import type { EventCardItem } from "@/lib/types/pagination";
import type { Radius } from "../config";
import type { NamedChurch, Point } from "../lib/near";

// What is held within a distance of a point. Never cached: a cache entry
// would keep where someone was.

const PAGE_SIZE = 10;

const EARTH_RADIUS = 6_371_000;

// Where a place is on a globe of radius 1. For the stored columns this must
// stay exactly the expression `addresses_globe_idx` is built on.
const onGlobe = (latitude: Prisma.Sql, longitude: Prisma.Sql) =>
  Prisma.sql`cube(ARRAY[
    cos(radians(${latitude})) * cos(radians(${longitude})),
    cos(radians(${latitude})) * sin(radians(${longitude})),
    sin(radians(${latitude}))
  ])`;

// The addresses in range, with how far each is. The distance between two points
// on the globe is a straight line through it (`<->`), which is turned into
// metres along the surface. The box is what uses the index; it takes in a
// little too much, hence the second test.
export function addressesInRange(
  { latitude, longitude }: Point,
  radius: Radius
) {
  const reach = 2 * Math.sin((radius * 1000) / (2 * EARTH_RADIUS));
  const here = onGlobe(
    Prisma.sql`${latitude}::float8`,
    Prisma.sql`${longitude}::float8`
  );
  const there = onGlobe(Prisma.sql`latitude`, Prisma.sql`longitude`);
  return Prisma.sql`
    SELECT id,
      ${2 * EARTH_RADIUS}::float8 * asin(least(1, (${here} <-> ${there}) / 2)) AS metres
    FROM addresses
    WHERE latitude IS NOT NULL
      AND cube_enlarge(${here}, ${reach}::float8, 3) @> ${there}
      AND (${here} <-> ${there}) <= ${reach}::float8`;
}

// Metres to each address in range, by its id.
export async function metresTo(point: Point, radius: Radius) {
  const rows = await prisma.$queryRaw<Array<{ id: string; metres: number }>>(
    addressesInRange(point, radius)
  );
  return new Map(rows.map((r) => [r.id, r.metres]));
}

// Soonest first, like every other Event list.
// With a follower, only the Events of the Churches they follow.
export async function getNearbyEvents(
  point: Point,
  radius: Radius,
  cursor: string | null,
  followerId: string | null = null
): Promise<{ items: EventCardItem[]; nextCursor: string | null }> {
  const metres = await metresTo(point, radius);
  const inRange = { in: [...metres.keys()] };
  const rows = await prisma.event.findMany({
    where: {
      ...upcomingPublicEvents(),
      ...(followerId && {
        church: { followers: { some: { userId: followerId } } },
      }),
      OR: [
        { atChurch: true, church: { addressId: inRange } },
        { addressId: inRange },
      ],
    },
    orderBy: [{ datetime: "asc" }, { id: "asc" }],
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    include: {
      ...EVENT_CARD_INCLUDE,
      church: { select: { name: true, addressId: true } },
    },
  });
  return {
    items: rows.slice(0, PAGE_SIZE).map((event) => ({
      ...event,
      distance: metres.get(event.addressId ?? event.church.addressId ?? ""),
    })),
    nextCursor: rows.length > PAGE_SIZE ? rows[PAGE_SIZE - 1].id : null,
  };
}

// Nearest first.
export async function getNearbyChurches(point: Point, radius: Radius) {
  const metres = await metresTo(point, radius);
  const churches = await prisma.church.findMany({
    where: { addressId: { in: [...metres.keys()] } },
    select: { id: true, addressId: true },
    orderBy: { name: "asc" },
  });
  return churches
    .map(({ id, addressId }) => ({
      id,
      distance: metres.get(addressId ?? "") ?? 0,
    }))
    .sort((a, b) => a.distance - b.distance);
}

const CHURCH_POINT = {
  id: true,
  name: true,
  address: { select: { latitude: true, longitude: true } },
} as const satisfies Prisma.ChurchSelect;

const hasPoint = {
  address: { latitude: { not: null } },
} satisfies Prisma.ChurchWhereInput;

export interface ChurchPoint {
  church: NamedChurch;
  point: Point;
}

function toChurchPoint(
  row: Prisma.ChurchGetPayload<{ select: typeof CHURCH_POINT }> | null
): ChurchPoint | null {
  const { latitude, longitude } = row?.address ?? {};
  if (!row || latitude == null || longitude == null) return null;
  return {
    church: { id: row.id, name: row.name },
    point: { latitude, longitude },
  };
}

export async function getChurchPoint(id: string) {
  return toChurchPoint(
    await prisma.church.findUnique({ where: { id }, select: CHURCH_POINT })
  );
}

// Where to measure from for a user whose position isn't known: the Church of
// the next Event of theirs, else the Church they followed last.
export async function getUsualChurchPoint(userId: string) {
  const next = await prisma.event.findFirst({
    where: {
      ...upcomingPublicEvents(),
      ...myEvents(userId),
      church: hasPoint,
    },
    orderBy: [{ datetime: "asc" }, { id: "asc" }],
    select: { church: { select: CHURCH_POINT } },
  });
  if (next) return toChurchPoint(next.church);

  const followed = await prisma.churchFollower.findFirst({
    where: { userId, church: hasPoint },
    orderBy: { createdAt: "desc" },
    select: { church: { select: CHURCH_POINT } },
  });
  return toChurchPoint(followed?.church ?? null);
}

// The Churches distances can be measured from.
export function getChurchesWithPoint(): Promise<NamedChurch[]> {
  return prisma.church.findMany({
    where: hasPoint,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}
