import { z } from "zod";
import { seriesAudienceIds } from "@/domains/events/audience";
import { isListed } from "@/domains/series/lib/visibility";
import { defineNotification } from "./define";

// The sessions brought back with it.
const data = z.object({
  seriesId: z.string(),
  sessionIds: z.array(z.string()),
});

export const seriesBackOn = defineNotification({
  type: "SERIES_BACK_ON",
  group: "your-events",
  label: "Series Back On",
  description:
    "Get notified when a cancelled series you've saved, or are going to a session of, is back on",
  data,
  snapshot: z.object({ seriesId: z.string(), seriesTitle: z.string() }),
  recipients: (db, { data }) => seriesAudienceIds(db, data),
  async snapshotFor(db, { seriesId }) {
    const series = await db.series.findUnique({
      where: { id: seriesId },
      select: { name: true, removedAt: true, cancelledAt: true },
    });
    return series && isListed(series)
      ? { seriesId, seriesTitle: series.name }
      : null;
  },
  render: ({ seriesId, seriesTitle }) => ({
    title: seriesTitle,
    body: "Back on",
    url: `/series/${seriesId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
