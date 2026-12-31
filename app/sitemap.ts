import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import { prisma } from "@/lib/db";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { listedSeries } from "@/domains/series/lib/visibility";
import { siteUrl } from "@/lib/site-url";

// Public pages only: the browse pages, every Church, Organiser and Series, and the
// Events still to come (or Live). Rebuilt at most hourly,
// or when something is removed.
async function publicPages() {
  "use cache";
  cacheLife("hours");
  // Removing or restoring something can't wait for the hour.
  cacheTag("sitemap");
  return Promise.all([
    prisma.church.findMany({ select: { id: true, updatedAt: true } }),
    prisma.organiser.findMany({ select: { id: true, updatedAt: true } }),
    prisma.series.findMany({
      where: listedSeries,
      select: { id: true, updatedAt: true },
    }),
    prisma.event.findMany({
      where: upcomingPublicEvents(),
      select: { id: true, updatedAt: true },
    }),
  ]);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Built per request, not at build time: builds have no database.
  await connection();
  const base = siteUrl();
  const url = (path: string) => new URL(path, base).toString();
  const [churches, organisers, series, events] = await publicPages();

  return [
    { url: url("/"), changeFrequency: "daily", priority: 1 },
    { url: url("/churches"), changeFrequency: "weekly" },
    { url: url("/series"), changeFrequency: "weekly" },
    ...churches.map((c) => ({
      url: url(`/churches/${c.id}`),
      lastModified: c.updatedAt,
    })),
    ...organisers.map((o) => ({
      url: url(`/organisers/${o.id}`),
      lastModified: o.updatedAt,
    })),
    ...series.map((s) => ({
      url: url(`/series/${s.id}`),
      lastModified: s.updatedAt,
    })),
    ...events.map((e) => ({
      url: url(`/events/${e.id}`),
      lastModified: e.updatedAt,
    })),
    { url: url("/terms"), changeFrequency: "yearly" },
    { url: url("/privacy"), changeFrequency: "yearly" },
  ];
}
