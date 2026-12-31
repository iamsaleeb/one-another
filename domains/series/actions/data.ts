"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { listedSeries } from "@/domains/series/lib/visibility";

// Lists count upcoming Events, which change as time passes as well as on
// writes, so they expire within minutes like the Event lists.
export async function getSeries() {
  cacheTag("series");
  cacheLife("minutes");
  return prisma.series.findMany({
    where: listedSeries,
    orderBy: { createdAt: "desc" },
    include: {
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
      church: { select: { id: true, name: true } },
      organiser: { select: { id: true, name: true } },
      events: {
        where: upcomingPublicEvents(),
        orderBy: { datetime: "asc" },
        include: { organiser: { select: { name: true } } },
      },
      _count: {
        select: {
          followers: true,
          // Every session ever published: with one, a Series is cancelled
          // rather than deleted.
          events: { where: { isDraft: false } },
        },
      },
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

// Name and Church only; edits invalidate `series-${id}`.
export async function getSeriesForEvent(seriesId: string) {
  cacheTag("series", `series-${seriesId}`);
  cacheLife("hours");
  return prisma.series.findUnique({
    where: { id: seriesId },
    select: {
      id: true,
      name: true,
      removedAt: true,
      cancelledAt: true,
      organiserId: true,
      organiser: { select: { id: true, name: true } },
      church: { select: { id: true, name: true } },
    },
  });
}
