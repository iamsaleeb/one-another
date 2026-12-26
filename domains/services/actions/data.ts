"use cache: remote";

import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/db";
import type { ChurchServices } from "../schedule";

const FIELDS = {
  id: true,
  name: true,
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
          customName: true,
          day: true,
          cancellations: { select: { date: true } },
        },
      },
      feastServices: {
        select: { ...FIELDS, cancellations: { select: { date: true } } },
      },
      passionWeekServices: {
        select: { ...FIELDS, customName: true, day: true },
      },
      datedServices: { select: { ...FIELDS, customName: true, date: true } },
    },
  });
  if (!church) return null;
  return {
    name: church.name,
    timezone: church.timezone,
    services: {
      weekly: church.weeklyServices,
      feasts: church.feastServices,
      passionWeek: church.passionWeekServices,
      dated: church.datedServices,
    } satisfies ChurchServices,
  };
}
