import { z } from "zod";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { runnerIds, seriesRunnerIds } from "@/domains/roles/reviewers";
import { defineNotification } from "./define";

const REMOVAL = { removedAt: true, removalReason: true } as const;

// To those who run it. Its Audience is never told: an Event they should hear
// about is cancelled before it is removed (see Removed in GLOSSARY.md).
export const contentRemoved = defineNotification({
  type: "CONTENT_REMOVED",
  group: "running",
  label: "Removed Content",
  description: "Get notified when an event or series you run is removed",
  data: z.object({ type: z.enum(["EVENT", "SERIES"]), id: z.string() }),
  snapshot: z.object({
    name: z.string(),
    reason: z.string(),
    url: z.string(),
  }),
  recipients: (db, { data: { type, id } }) =>
    type === "EVENT" ? runnerIds(db, id) : seriesRunnerIds(db, id),
  async snapshotFor(db, { type, id }) {
    const [name, removed] =
      type === "EVENT"
        ? await db.event
            .findUnique({ where: { id }, select: { title: true, ...REMOVAL } })
            .then((e) => [e?.title, e] as const)
        : await db.series
            .findUnique({ where: { id }, select: { name: true, ...REMOVAL } })
            .then((s) => [s?.name, s] as const);
    return name !== undefined && removed?.removedAt
      ? {
          name,
          reason: removed.removalReason ?? "",
          url: `/${RESOURCE_PATHS[type]}/${id}`,
        }
      : null;
  },
  render: ({ name, reason, url }) => ({
    title: name,
    body: `Removed: ${reason}`,
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
