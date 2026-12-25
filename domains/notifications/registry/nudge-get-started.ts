import { z } from "zod";
import { defineNotification } from "./define";

export const nudgeGetStarted = defineNotification({
  type: "NUDGE_GET_STARTED",
  group: "following",
  label: "Getting Started",
  description: "Get a reminder to find your church if you don't follow one yet",
  data: z.object({ userId: z.string() }),
  snapshot: z.object({}),
  async recipients(db, { data: { userId } }) {
    const followed = await db.churchFollower.count({ where: { userId } });
    return followed === 0 ? [userId] : [];
  },
  snapshotFor: async () => ({}),
  render: () => ({
    title: "Find your church",
    body: "Follow a church to see its events",
    url: "/churches",
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
