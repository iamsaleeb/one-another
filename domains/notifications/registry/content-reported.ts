import { ReportTargetType } from "@prisma/client";
import { z } from "zod";
import {
  reportHref,
  type ReportSnapshot,
} from "@/domains/moderation/lib/targets";
import { defineNotification } from "./define";

// To platform admins, once per target while its reports wait. Never says who
// reported it.
export const contentReported = defineNotification({
  type: "CONTENT_REPORTED",
  group: "platform",
  label: "Reports",
  description: "Get notified when content or a person is reported",
  data: z.object({ type: z.enum(ReportTargetType), id: z.string() }),
  snapshot: z.object({ name: z.string(), url: z.string() }),
  async recipients(db) {
    const admins = await db.platformRoleAssignment.findMany({
      where: { role: "PLATFORM_ADMIN" },
      select: { userId: true },
    });
    return admins.map((a) => a.userId);
  },
  async snapshotFor(db, target) {
    const report = await db.report.findFirst({
      where: { targetType: target.type, targetId: target.id, status: "OPEN" },
      orderBy: { createdAt: "asc" },
      select: { snapshot: true },
    });
    return report
      ? {
          name: (report.snapshot as unknown as ReportSnapshot).name,
          url: reportHref(target),
        }
      : null;
  },
  render: ({ name, url }) => ({ title: name, body: "New report", url }),
  channels: ["PUSH"],
  pushDefault: true,
});
