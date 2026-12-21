"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { ADDRESS_SELECT } from "@/domains/locations/dal/addresses";

// Lists count upcoming Events, which change as time passes as well as on
// writes, so they expire within minutes like the Event lists.
export async function getSeries() {
  cacheTag("series");
  cacheLife("minutes");
  return prisma.series.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      address: { select: ADDRESS_SELECT },
      church: { select: { address: { select: ADDRESS_SELECT } } },
      _count: {
        select: {
          events: { where: upcomingPublicEvents() },
        },
      },
    },
  });
}

export async function getSeriesById(id: string) {
  cacheTag("series", `series-${id}`);
  cacheLife("minutes");
  return prisma.series.findUnique({
    where: { id },
    include: {
      church: {
        select: { id: true, name: true, address: { select: ADDRESS_SELECT } },
      },
      address: { select: ADDRESS_SELECT },
      organiser: { select: { id: true, name: true } },
      events: {
        where: upcomingPublicEvents(),
        orderBy: { datetime: "asc" },
        include: { organiser: { select: { name: true } } },
      },
      _count: { select: { followers: true } },
    },
  });
}

// Per-user series follow — short TTL, separate cache key space
export async function getMySeriesFollow(seriesId: string, userId: string) {
  cacheTag(`series-${seriesId}`, `user-follow-series-${userId}-${seriesId}`);
  cacheLife("seconds");
  return prisma.seriesFollower.findUnique({
    where: { seriesId_userId: { seriesId, userId } },
    select: { userId: true },
  });
}

// What a session takes from it; edits invalidate `series-${id}`.
export async function getSeriesForEvent(seriesId: string) {
  cacheTag("series", `series-${seriesId}`);
  cacheLife("hours");
  return prisma.series.findUnique({
    where: { id: seriesId },
    select: {
      id: true,
      name: true,
      // A new session starts at its Series' place.
      location: true,
      atChurch: true,
      address: { select: ADDRESS_SELECT },
      organiserId: true,
      organiser: { select: { id: true, name: true } },
      church: {
        select: { id: true, name: true, address: { select: ADDRESS_SELECT } },
      },
    },
  });
}
