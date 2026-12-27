"use cache: remote";

import { cacheTag, cacheLife } from "next/cache";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { publicSeries } from "@/domains/series/lib/visibility";

// An Organiser's public page: its profile, its Church, and what it hosts
// that is still to come. Its Events and Series change with their own
// lifecycles, which refresh the Event lists and Series; upcoming Events also
// change as time passes, so it expires within minutes.
export async function getOrganiserById(id: string) {
  cacheTag("organisers", `organiser-${id}`, "events-list", "series");
  cacheLife("minutes");
  return prisma.organiser.findUnique({
    where: { id },
    include: {
      church: { select: { id: true, name: true } },
      events: {
        where: upcomingPublicEvents(),
        orderBy: { datetime: "asc" },
        take: 20,
      },
      series: {
        where: publicSeries,
        orderBy: { createdAt: "desc" },
        include: {
          _count: { select: { events: { where: upcomingPublicEvents() } } },
        },
      },
    },
  });
}
