"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { EVENT_CARD_INCLUDE } from "@/domains/events/lib/card-include";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import type { Prisma } from "@prisma/client";
import {
  SEARCH_LIMIT,
  type TypeFilter,
  type WhenFilter,
} from "@/lib/types/search";
import { whenRange } from "@/lib/search-range";
import { categoryIdsMatching } from "@/domains/events/categories";
import {
  similarChurchIds,
  similarEventIds,
} from "@/domains/profile/dal/similar";

export interface SearchFilters {
  query: string;
  type?: TypeFilter;
  category?: string;
  when?: WhenFilter;
  // The searcher's IANA timezone, which "today" and "this weekend" are in.
  timeZone?: string;
}

// TTL policy: profile → hours | notification preferences → minutes | search → minutes
export async function getProfileUser(userId: string) {
  cacheTag(`user-${userId}`);
  cacheLife("hours");
  return prisma.user.findUnique({
    where: { id: userId },
    select: { phone: true, dateOfBirth: true },
  });
}

export async function getStoredNotificationPreferences(userId: string) {
  cacheTag(`user-notifications-${userId}`);
  cacheLife("minutes");
  return prisma.notificationPreference.findMany({
    where: { userId },
    select: { type: true, enabled: true, config: true },
  });
}

// Looked up apart from the Events: one OR that reaches into a joined table
// cannot use the Events' trigram indexes.
async function organiserIdsMatching(query: string): Promise<string[]> {
  const rows = await prisma.organiser.findMany({
    where: { name: { contains: query, mode: "insensitive" } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

// Search results are time-sensitive (today/tomorrow/weekend filters), so use a short TTL.
// Up to SEARCH_LIMIT Events and as many Churches. When nothing contains the
// text, what is spelled like it, marked `similar`.
export async function searchEventsAndChurches(filters: SearchFilters) {
  cacheLife("minutes");
  cacheTag("events-list", "churches");
  const { query, type = "all", category, when } = filters;
  if (!(query || category || when)) return { events: [], churches: [] };

  const wantsEvents = type !== "churches";
  const wantsChurches = type === "churches" || (type === "all" && !!query);
  const range = when && whenRange(when, filters.timeZone);

  const findEvents = (match: Prisma.EventWhereInput) =>
    prisma.event.findMany({
      where: {
        ...upcomingPublicEvents(),
        // A Category id; one no Category has matches nothing.
        ...(category && { category }),
        ...(range && { datetime: range }),
        ...match,
      },
      include: EVENT_CARD_INCLUDE,
      orderBy: [{ datetime: "asc" }, { id: "asc" }],
      take: SEARCH_LIMIT,
    });
  const findChurches = (where: Prisma.ChurchWhereInput) =>
    prisma.church.findMany({
      where,
      select: {
        id: true,
        name: true,
        address: { select: { suburb: true, city: true } },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: SEARCH_LIMIT,
    });

  if (!query) {
    const [events, churches] = await Promise.all([
      wantsEvents ? findEvents({}) : [],
      wantsChurches ? findChurches({}) : [],
    ]);
    return { events, churches };
  }

  const contains = { contains: query, mode: "insensitive" } as const;
  const [events, churches] = await Promise.all([
    wantsEvents
      ? organiserIdsMatching(query).then((ids) =>
          findEvents({
            OR: [
              { title: contains },
              { location: contains },
              { organiserId: { in: ids } },
              // Rows hold Category ids, so the text is matched against labels.
              { category: { in: categoryIdsMatching(query) } },
            ],
          })
        )
      : [],
    wantsChurches
      ? findChurches({
          OR: [
            { name: contains },
            {
              address: {
                OR: [
                  { street: contains },
                  { suburb: contains },
                  { city: contains },
                  { postcode: contains },
                ],
              },
            },
          ],
        })
      : [],
  ]);
  if (events.length > 0 || churches.length > 0) return { events, churches };

  const [similarEvents, similarChurches] = await Promise.all([
    wantsEvents
      ? similarEventIds(query, category, range).then((ids) =>
          findEvents({ id: { in: ids } })
        )
      : [],
    wantsChurches
      ? similarChurchIds(query).then((ids) => findChurches({ id: { in: ids } }))
      : [],
  ]);
  return { events: similarEvents, churches: similarChurches, similar: true };
}
