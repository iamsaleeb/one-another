// Minimal rows for db tests. Each factory fills only what the schema requires.
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, type GrantsFixture } from "@/domains/roles/testing";

export function makeUser(id: string) {
  return prisma.user.create({ data: { id, email: `${id}@test.local` } });
}

export function makeChurch(id: string) {
  return prisma.church.create({
    data: { id, name: `Church ${id}`, description: "" },
  });
}

export function makeWeeklyService(
  id: string,
  churchId: string,
  data: Partial<Prisma.WeeklyServiceUncheckedCreateInput> = {}
) {
  return prisma.weeklyService.create({
    data: {
      id,
      churchId,
      day: "SUNDAY",
      name: "DIVINE_LITURGY",
      startTime: "08:00",
      ...data,
    },
  });
}

export function makeFeastService(
  id: string,
  churchId: string,
  data: Partial<Prisma.FeastServiceUncheckedCreateInput> = {}
) {
  return prisma.feastService.create({
    data: { id, churchId, name: "NATIVITY", startTime: "19:00", ...data },
  });
}

export function makePassionWeekService(
  id: string,
  churchId: string,
  data: Partial<Prisma.PassionWeekServiceUncheckedCreateInput> = {}
) {
  return prisma.passionWeekService.create({
    data: {
      id,
      churchId,
      day: "GOOD_FRIDAY",
      name: "GOOD_FRIDAY_PRAYERS",
      startTime: "08:00",
      ...data,
    },
  });
}

export function makeDatedService(
  id: string,
  churchId: string,
  data: Partial<Prisma.DatedServiceUncheckedCreateInput> & { date: string }
) {
  return prisma.datedService.create({
    data: {
      id,
      churchId,
      name: "DIVINE_LITURGY",
      startTime: "08:00",
      ...data,
    },
  });
}

export function makeOrganiser(id: string, churchId: string) {
  return prisma.organiser.create({
    data: { id, churchId, name: `Organiser ${id}`, description: "" },
  });
}

export function makeSeries(
  id: string,
  churchId: string,
  organiserId: string | null = null,
  data: Partial<Prisma.SeriesUncheckedCreateInput> = {}
) {
  return prisma.series.create({
    data: {
      id,
      churchId,
      organiserId,
      name: `Series ${id}`,
      description: "",
      cadence: "WEEKLY",
      location: "",
      category: "BIBLE_STUDY",
      ...data,
    },
  });
}

export function makeEvent(
  data: Partial<Prisma.EventUncheckedCreateInput> & {
    id: string;
    churchId: string;
  }
) {
  return prisma.event.create({
    data: {
      title: `Event ${data.id}`,
      category: "BIBLE_STUDY",
      description: "",
      ...data,
    },
  });
}

export async function attend(eventId: string, userId: string) {
  await prisma.eventAttendee.create({ data: { eventId, userId } });
}

export async function follow(seriesId: string, userId: string) {
  await prisma.seriesFollower.create({ data: { seriesId, userId } });
}

// Write options acting as `userId` with these Grants (a guest when null).
export function as(userId: string | null, userGrants: GrantsFixture = {}) {
  return {
    ability: buildAbility(userId ? grants(userGrants) : null),
    userId,
  };
}

// The recorded occurrence, if any (see domains/notifications/triggers.ts).
export function triggerOf(type: NotificationType, key: string) {
  return prisma.notificationTrigger.findUnique({
    where: { type_key: { type, key } },
  });
}
