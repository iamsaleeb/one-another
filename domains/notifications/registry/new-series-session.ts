import { z } from "zod";
import { formatInZone } from "@/lib/datetime";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { defineNotification } from "./define";

const data = z.object({ seriesId: z.string(), eventId: z.string() });

export const newSeriesSession = defineNotification({
  type: "NEW_SERIES_SESSION",
  group: "following",
  label: "New Series Sessions",
  description:
    "Get notified when a new session is added to a series you've saved",
  data,
  snapshot: data.extend({
    seriesTitle: z.string(),
    eventTitle: z.string(),
    eventDatetime: z.iso.datetime().nullable(),
    timezone: z.string().nullable(),
  }),
  async recipients(db, { data: { seriesId } }) {
    const followers = await db.seriesFollower.findMany({
      where: { seriesId },
      select: { userId: true },
    });
    return followers.map((f) => f.userId);
  },
  async snapshotFor(db, { seriesId, eventId }) {
    const [series, event] = await Promise.all([
      db.series.findUnique({
        where: { id: seriesId },
        select: { name: true },
      }),
      db.event.findUnique({
        where: { id: eventId },
        select: {
          title: true,
          datetime: true,
          timezone: true,
          isDraft: true,
          cancelledAt: true,
          removedAt: true,
          series: { select: { removedAt: true } },
        },
      }),
    ]);
    return series && event && isPubliclyVisible(event) && !event.cancelledAt
      ? {
          seriesId,
          seriesTitle: series.name,
          eventId,
          eventTitle: event.title,
          eventDatetime: event.datetime?.toISOString() ?? null,
          timezone: event.timezone,
        }
      : null;
  },
  render: ({ seriesTitle, eventId, eventTitle, eventDatetime, timezone }) => ({
    title: seriesTitle,
    body: [
      `New session: ${eventTitle}`,
      ...(eventDatetime
        ? [formatInZone(new Date(eventDatetime), timezone)]
        : []),
    ].join(", "),
    url: `/events/${eventId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
