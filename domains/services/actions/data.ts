"use cache: remote";

import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";

const FIELDS = {
  id: true,
  name: true,
  customName: true,
  language: true,
  note: true,
  startTime: true,
  endTime: true,
} as const;

// Every service of a Church. What to show of them depends on the time, so the
// caller works it out (see schedule.ts); nothing here goes stale by itself.
export async function getChurchServices(churchId: string) {
  cacheTag(`church-${churchId}`);
  cacheLife("minutes");
  const church = await prisma.church.findUnique({
    where: { id: churchId },
    select: {
      name: true,
      timezone: true,
      weeklyServices: {
        select: {
          ...FIELDS,
          day: true,
          cancellations: { select: { date: true } },
        },
      },
      datedServices: { select: { ...FIELDS, date: true } },
    },
  });
  if (!church) return null;
  const { name, timezone, weeklyServices, datedServices } = church;
  return { name, timezone, weekly: weeklyServices, dated: datedServices };
}
