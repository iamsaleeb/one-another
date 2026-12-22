jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));
jest.mock("@/auth", () => ({
  auth: jest.fn(async () => ({ user: { id: "u1" } })),
}));

import { prisma } from "@/lib/db";
import { as, makeChurch, makeEvent, makeUser } from "@/test/db/factories";
import type { CreateEventInput } from "@/domains/events/validations/event";
import {
  attendEvent,
  cancelEvent,
  saveEvent,
  saveEventForUser,
  uncancelEvent,
} from "@/domains/events/lifecycle";
import { updateNotificationPreferenceAction } from "../actions/notifications";
import { REMINDER_OFFSETS, syncReminderTriggers } from "../reminders";

const HOUR = 60 * 60_000;
const START = new Date("2030-06-01T10:00:00.000Z");
const ENQUEUED = new Date("2029-01-01T00:00:00.000Z");

const before = (start: Date, hours: number) =>
  new Date(start.getTime() - hours * HOUR);

// A complete Event, as the wizard sends it, ending two hours after it starts.
function input(over: Partial<CreateEventInput> = {}): CreateEventInput {
  const start = over.datetimeISO ? new Date(over.datetimeISO) : START;
  return {
    title: "Sunday Worship",
    date: start.toISOString().slice(0, 10),
    time: "10:00",
    datetimeISO: start.toISOString(),
    endDate: start.toISOString().slice(0, 10),
    endTime: "12:00",
    endDatetimeISO: new Date(start.getTime() + 2 * HOUR).toISOString(),
    location: "Main Hall",
    category: "YOUTH_MEETING",
    description: "Weekly service",
    churchId: "c1",
    questions: [],
    ...over,
  };
}

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

const reminders = () =>
  prisma.notificationTrigger.findMany({
    where: { type: "EVENT_REMINDER" },
    orderBy: { fireAt: "asc" },
  });

const reminder = (hours: number) =>
  prisma.notificationTrigger.findUniqueOrThrow({
    where: { type_key: { type: "EVENT_REMINDER", key: `e1:${hours}` } },
  });

const publish = () => saveEvent("e1", input({ isDraft: false }), admin());

beforeEach(async () => {
  await Promise.all(["admin", "u1"].map((id) => makeUser(id)));
  await makeChurch("c1");
  await makeEvent({ id: "e1", churchId: "c1", isDraft: true, datetime: START });
});

it("offers the offsets a reminder preference can choose", () => {
  expect(REMINDER_OFFSETS).toEqual([1, 2, 4, 24]);
});

it("publishing an Event days away creates one trigger per offset", async () => {
  expect(await reminders()).toEqual([]);

  expect(await publish()).toEqual({});

  expect(await reminders()).toEqual(
    [24, 4, 2, 1].map((hours) =>
      expect.objectContaining({
        key: `e1:${hours}`,
        fireAt: before(START, hours),
        data: { eventId: "e1", hours, eventDatetime: START.toISOString() },
        generation: 0,
        firedAt: null,
        withdrawnAt: null,
      })
    )
  );
});

it("a draft has none", async () => {
  await saveEvent("e1", input({ title: "Still drafting" }), admin());

  expect(await reminders()).toEqual([]);
});

it("an Event 3 hours away gets the 1 and 2 hour triggers only", async () => {
  await prisma.event.update({ where: { id: "e1" }, data: { isDraft: false } });

  await syncReminderTriggers(prisma, "e1", before(START, 3));

  expect((await reminders()).map((t) => t.key)).toEqual(["e1:2", "e1:1"]);
});

describe("a save once an offset's time has come", () => {
  const MINUTE = 60_000;

  beforeEach(async () => {
    await publish();
    // As dispatch leaves them once each is queued.
    await prisma.notificationTrigger.updateMany({
      data: { enqueuedAt: ENQUEUED },
    });
  });

  // All but when each was last written: the 1 hour one, still ahead, is
  // re-recorded unchanged.
  const unchanged = async () =>
    (await reminders()).map(({ updatedAt: _, ...t }) => t);

  it("leaves a due reminder, and the rest, as they were", async () => {
    const triggers = await unchanged();

    // A title-only save is a sync with the start unchanged.
    await syncReminderTriggers(
      prisma,
      "e1",
      new Date(before(START, 2).getTime() + MINUTE)
    );

    expect(await unchanged()).toEqual(triggers);
  });

  it("leaves a fired reminder's pushes on their way", async () => {
    const fired = await prisma.notificationTrigger.update({
      where: { type_key: { type: "EVENT_REMINDER", key: "e1:2" } },
      data: { firedAt: before(START, 2) },
    });
    const notification = await prisma.notification.create({
      data: {
        userId: "u1",
        triggerId: fired.id,
        generation: fired.generation,
        type: fired.type,
        data: {},
        deliveries: { create: { channel: "PUSH", status: "PENDING" } },
      },
    });

    await syncReminderTriggers(
      prisma,
      "e1",
      new Date(before(START, 2).getTime() + MINUTE)
    );

    expect(await reminder(2)).toEqual(fired);
    expect(
      await prisma.delivery.findMany({
        where: { notificationId: notification.id },
      })
    ).toEqual([expect.objectContaining({ status: "PENDING" })]);
  });

  it("withdraws those whose time has passed for a new start", async () => {
    await prisma.notificationTrigger.update({
      where: { type_key: { type: "EVENT_REMINDER", key: "e1:24" } },
      data: { firedAt: before(START, 24) },
    });
    const earlier = before(START, 1);
    await prisma.event.update({
      where: { id: "e1" },
      data: { datetime: earlier },
    });

    await syncReminderTriggers(prisma, "e1", before(START, 2.5));

    for (const hours of [24, 4, 2])
      expect(await reminder(hours)).toMatchObject({
        withdrawnAt: expect.any(Date),
      });
    expect(await reminder(1)).toMatchObject({
      fireAt: before(earlier, 1),
      withdrawnAt: null,
      enqueuedAt: null,
    });
  });
});

it("cancelling withdraws all four, and un-cancelling revives the unfired", async () => {
  await publish();
  await prisma.notificationTrigger.update({
    where: { type_key: { type: "EVENT_REMINDER", key: "e1:24" } },
    data: { firedAt: new Date(), enqueuedAt: ENQUEUED },
  });

  await cancelEvent("e1", "Rain", admin());
  expect(await reminders()).toEqual(
    REMINDER_OFFSETS.map(() =>
      expect.objectContaining({ withdrawnAt: expect.any(Date) })
    )
  );

  await uncancelEvent("e1", admin());
  for (const hours of [1, 2, 4])
    expect(await reminder(hours)).toMatchObject({
      withdrawnAt: null,
      firedAt: null,
      generation: 0,
    });
  // Already sent for this start time: not sent again.
  expect(await reminder(24)).toMatchObject({
    withdrawnAt: expect.any(Date),
    firedAt: expect.any(Date),
    generation: 0,
  });
});

it("moving the start a day later moves the unfired triggers", async () => {
  await publish();
  const later = new Date(START.getTime() + 24 * HOUR);

  await saveEvent("e1", input({ datetimeISO: later.toISOString() }), admin());

  expect(await reminders()).toEqual(
    [24, 4, 2, 1].map((hours) =>
      expect.objectContaining({
        fireAt: before(later, hours),
        data: { eventId: "e1", hours, eventDatetime: later.toISOString() },
        generation: 0,
        withdrawnAt: null,
      })
    )
  );
});

describe("a fired 24 hour reminder", () => {
  beforeEach(async () => {
    await publish();
    await prisma.notificationTrigger.update({
      where: { type_key: { type: "EVENT_REMINDER", key: "e1:24" } },
      data: { firedAt: new Date(), enqueuedAt: ENQUEUED },
    });
  });

  it("fires again, as a new generation, once the start moves", async () => {
    const later = new Date(START.getTime() + 24 * HOUR);

    await saveEvent("e1", input({ datetimeISO: later.toISOString() }), admin());

    expect(await reminder(24)).toMatchObject({
      generation: 1,
      firedAt: null,
      enqueuedAt: null,
      fireAt: before(later, 24),
      data: { eventId: "e1", hours: 24, eventDatetime: later.toISOString() },
    });
  });

  it("is left alone by a save that keeps the start", async () => {
    const fired = await reminder(24);

    await saveEvent("e1", input({ title: "Renamed" }), admin());

    expect(await reminder(24)).toEqual(fired);
  });
});

it("saves that keep the start leave every trigger's queue message standing", async () => {
  await publish();
  // As dispatch leaves them once each is queued.
  await prisma.notificationTrigger.updateMany({
    data: { enqueuedAt: ENQUEUED },
  });

  await saveEvent("e1", input({ title: "Renamed" }), admin());
  await saveEvent("e1", input({ title: "Renamed" }), admin());

  expect(await reminders()).toEqual(
    REMINDER_OFFSETS.map(() =>
      expect.objectContaining({ enqueuedAt: ENQUEUED, generation: 0 })
    )
  );
});

it("a missing Event has none", async () => {
  await publish();
  await prisma.event.delete({ where: { id: "e1" } });

  await syncReminderTriggers(prisma, "e1");

  expect(await reminders()).toEqual(
    REMINDER_OFFSETS.map(() =>
      expect.objectContaining({ withdrawnAt: expect.any(Date) })
    )
  );
});

it("attending writes no reminder", async () => {
  await makeEvent({
    id: "e2",
    churchId: "c1",
    datetime: START,
    requiresRegistration: true,
  });

  expect(await attendEvent("e2", {}, as("u1"))).toEqual({});

  expect(await prisma.notificationTrigger.count()).toBe(0);
  expect(await prisma.legacyNotification.count()).toBe(0);
});

it("updating the reminder preference writes only the preference", async () => {
  await publish();
  await saveEventForUser("e1", as("u1"));
  const triggers = await reminders();

  expect(
    await updateNotificationPreferenceAction("EVENT_REMINDER", true, {
      hoursBeforeEvent: 24,
    })
  ).toEqual({});

  expect(await prisma.notificationPreference.findMany()).toEqual([
    expect.objectContaining({
      userId: "u1",
      type: "EVENT_REMINDER",
      config: { hoursBeforeEvent: 24 },
    }),
  ]);
  expect(await reminders()).toEqual(triggers);
  expect(await prisma.legacyNotification.count()).toBe(0);
});
