// Minimal rows for db tests. Each factory fills only what the schema requires.
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { buildAbility } from "@/domains/roles/lib/ability";
import type { Grants } from "@/domains/roles/lib/grants";
import { grants } from "@/domains/roles/testing";

export function makeUser(id: string) {
  return prisma.user.create({ data: { id, email: `${id}@test.local` } });
}

export function makeAddress(
  id: string,
  over: Partial<Prisma.AddressCreateInput> = {}
) {
  return prisma.address.create({
    data: { id, street: `${id} Main St`, city: "Sydney", ...over },
  });
}

// With an address, `address-${id}`, as an Event needs one to be published.
export function makeChurch(
  id: string,
  address: Partial<Prisma.AddressCreateInput> = {}
) {
  return prisma.church.create({
    data: {
      id,
      name: `Church ${id}`,
      description: "",
      address: {
        create: {
          id: `address-${id}`,
          street: `${id} Main St`,
          city: "Sydney",
          ...address,
        },
      },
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
  organiserId: string | null = null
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
export function as(userId: string | null, userGrants: Partial<Grants> = {}) {
  return {
    ability: buildAbility(userId ? grants(userGrants) : null),
    userId,
  };
}

// Notifications still waiting to go out.
export function pending(
  type: NotificationType,
  where: Prisma.NotificationWhereInput = {}
) {
  return prisma.notification.findMany({
    where: { type, sentAt: null, cancelledAt: null, ...where },
    orderBy: { userId: "asc" },
  });
}
