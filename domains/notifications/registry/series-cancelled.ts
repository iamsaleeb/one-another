import { z } from "zod";
import { seriesAudienceIds } from "@/domains/events/audience";
import { defineNotification } from "./define";

// The sessions cancelled with it: their own cancelledAt says so only until the
// Series is back on, so the trigger names them.
const data = z.object({
  seriesId: z.string(),
  sessionIds: z.array(z.string()),
});

export const seriesCancelled = defineNotification({
  type: "SERIES_CANCELLED",
  group: "your-events",
  label: "Series Cancellations",
  description:
    "Get notified when a series you've saved, or are going to a session of, is cancelled",
  data,
  snapshot: z.object({
    seriesId: z.string(),
    seriesTitle: z.string(),
    reason: z.string().nullable(),
  }),
  recipients: (db, { data }) => seriesAudienceIds(db, data),
  // Still said of a removed Series, as of a removed Event: cancelling first is
  // how its Audience hears that it isn't happening.
  async snapshotFor(db, { seriesId }) {
    const series = await db.series.findUnique({
      where: { id: seriesId },
      select: { name: true, cancellationReason: true },
    });
    return (
      series && {
        seriesId,
        seriesTitle: series.name,
        reason: series.cancellationReason || null,
      }
    );
  },
  render: ({ seriesId, seriesTitle, reason }) => ({
    title: seriesTitle,
    body: reason ? `Cancelled: ${reason}` : "Cancelled",
    url: `/series/${seriesId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
