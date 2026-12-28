import { z } from "zod";
import { formatInZone } from "@/lib/datetime";
import { publicEvent } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({ churchId: z.string(), since: z.iso.datetime() });

export const churchNewEvents = defineNotification({
  type: "CHURCH_NEW_EVENTS",
  group: "following",
  label: "New Church Events",
  description: "Get notified when a church you follow adds new events",
  data,
  snapshot: z.object({
    churchId: z.string(),
    churchName: z.string(),
    events: z
      .array(
        z.object({
          id: z.string(),
          title: z.string(),
          datetime: z.iso.datetime(),
          timezone: z.string().nullable(),
          // Set when this is the first session of a Series.
          newSeries: z.object({ id: z.string(), title: z.string() }).nullable(),
        })
      )
      .min(1),
  }),
  async recipients(db, { data: { churchId } }) {
    const followers = await db.churchFollower.findMany({
      where: { churchId },
      select: { userId: true },
    });
    return followers.map((f) => f.userId);
  },
  async snapshotFor(db, { churchId, since }) {
    const church = await db.church.findUnique({
      where: { id: churchId },
      select: { name: true },
    });
    if (!church) return null;

    const published = await db.event.findMany({
      where: {
        churchId,
        publishedAt: { gte: new Date(since) },
        ...publicEvent,
        cancelledAt: null,
        datetime: { gt: new Date() },
      },
      orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        datetime: true,
        timezone: true,
        series: {
          select: {
            id: true,
            name: true,
            // Its first published session. One cancelled before it could be
            // announced doesn't count.
            events: {
              where: {
                publishedAt: { not: null },
                OR: [
                  { publishedAt: { lt: new Date(since) } },
                  { cancelledAt: null },
                  { cancelledAt: { lt: new Date(since) } },
                ],
              },
              orderBy: [{ publishedAt: "asc" }, { id: "asc" }],
              take: 1,
              select: { id: true },
            },
          },
        },
      },
    });

    // A Series' later sessions are left to its own followers
    // (NEW_SERIES_SESSION), so nobody hears of a session twice.
    const events = published.flatMap(
      ({ id, title, datetime, timezone, series }) =>
        !datetime || (series && series.events[0]?.id !== id)
          ? []
          : [
              {
                id,
                title,
                datetime: datetime.toISOString(),
                timezone,
                newSeries: series && { id: series.id, title: series.name },
              },
            ]
    );
    return events.length ? { churchId, churchName: church.name, events } : null;
  },
  render: ({ churchId, churchName, events }) => {
    const [first] = events;
    const title = churchName;
    if (!first || events.length > 1)
      return {
        title,
        body: `${events.length} new events`,
        url: `/churches/${churchId}`,
      };
    const { newSeries } = first;
    return newSeries
      ? {
          title,
          body: `New series: ${newSeries.title}`,
          url: `/series/${newSeries.id}`,
        }
      : {
          title,
          body: `New event: ${first.title}, ${formatInZone(new Date(first.datetime), first.timezone)}`,
          url: `/events/${first.id}`,
        };
  },
  channels: ["PUSH"],
  pushDefault: true,
  batch: "window",
});
