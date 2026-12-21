"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { ADDRESS_SELECT } from "@/domains/locations/dal/addresses";

// TTL policy: church list → hours (churches rarely added/removed)
//             church detail → hours (content changes infrequently)
export async function getChurches() {
  cacheTag("churches");
  cacheLife("hours");
  return prisma.church.findMany({
    select: {
      id: true,
      name: true,
      photoUrl: true,
      address: { select: { suburb: true, city: true } },
    },
    orderBy: { name: "asc" },
  });
}

// Per-user followed church ids — short TTL, busted on follow/unfollow
export async function getMyFollowedChurchIds(userId: string) {
  cacheTag(`user-follows-${userId}`);
  cacheLife("seconds");
  const follows = await prisma.churchFollower.findMany({
    where: { userId },
    select: { churchId: true },
  });
  return follows.map((f) => f.churchId);
}

export async function getChurchById(id: string) {
  cacheTag("churches", `church-${id}`);
  cacheLife("minutes");
  return prisma.church.findUnique({
    where: { id },
    include: {
      address: true,
      serviceTimes: true,
      events: {
        where: upcomingPublicEvents(),
        orderBy: { datetime: "asc" },
        take: 20,
        include: { organiser: { select: { name: true } } },
      },
      series: {
        orderBy: { createdAt: "desc" },
        include: {
          address: { select: ADDRESS_SELECT },
          _count: {
            select: {
              events: {
                where: upcomingPublicEvents(),
              },
            },
          },
        },
      },
      organisers: {
        select: { id: true, name: true, description: true, photoUrl: true },
        orderBy: { name: "asc" },
      },
      _count: { select: { followers: true } },
    },
  });
}

// Per-user follow status — short TTL, separate cache key space
export async function getMyChurchFollow(churchId: string, userId: string) {
  cacheTag(`church-${churchId}`, `user-follow-church-${userId}-${churchId}`);
  cacheLife("seconds");
  return prisma.churchFollower.findUnique({
    where: { churchId_userId: { churchId, userId } },
    select: { userId: true },
  });
}

// Churches with their event managers, for the admin screen. Which Churches a user
// may manage is decided by the caller via getChurchTargets("manage_members").
export async function getChurchesWithEventManagers(churchIds: string[]) {
  if (churchIds.length === 0) return [];
  cacheTag("churches");
  cacheLife("hours");
  const churches = await prisma.church.findMany({
    where: { id: { in: churchIds } },
    select: {
      id: true,
      name: true,
      memberships: {
        where: { role: "EVENT_MANAGER" },
        select: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { user: { name: "asc" } },
      },
    },
    orderBy: { name: "asc" },
  });
  return churches.map((c) => ({
    id: c.id,
    name: c.name,
    eventManagers: c.memberships.map((mb) => mb.user),
  }));
}
