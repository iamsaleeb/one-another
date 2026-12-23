import { z } from "zod";
import { defineNotification } from "./define";

const data = z.object({ seriesId: z.string(), eventId: z.string() });

export const newSeriesSession = defineNotification({
  type: "NEW_SERIES_SESSION",
  group: "following",
  label: "New Series Sessions",
  description:
    "Get notified when a new session is added to a series you've saved",
  data,
  snapshot: data.extend({ eventTitle: z.string() }),
  async recipients(db, { data: { seriesId } }) {
    const followers = await db.seriesFollower.findMany({
      where: { seriesId },
      select: { userId: true },
    });
    return followers.map((f) => f.userId);
  },
  async snapshotFor(db, { seriesId, eventId }) {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: { title: true },
    });
    return event ? { seriesId, eventId, eventTitle: event.title } : null;
  },
  render: ({ eventId, eventTitle }) => ({
    title: "New Session Added",
    body: `A new session has been added: ${eventTitle}`,
    url: `/events/${eventId}`,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
