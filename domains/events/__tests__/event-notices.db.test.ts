jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import type { NotificationType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import type { Transport } from "@/domains/notifications/transport";
import { as, attend, makeChurch, makeUser } from "@/test/db/factories";
import type { CreateEventInput } from "../validations/event";
import {
  cancelEvent,
  createEvent,
  saveEvent,
  uncancelEvent,
} from "../lifecycle";

const START = "2030-06-01T10:00:00.000Z";
const LATER = "2030-06-01T11:00:00.000Z";

function input(over: Partial<CreateEventInput> = {}): CreateEventInput {
  const start = new Date(over.datetimeISO ?? START);
  return {
    title: "Youth Night",
    date: "2030-06-01",
    time: "10:00",
    datetimeISO: start.toISOString(),
    endDate: "2030-06-01",
    endTime: "12:00",
    endDatetimeISO: new Date(start.getTime() + 2 * 3_600_000).toISOString(),
    timezone: "Australia/Sydney",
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

const transport: Transport = {
  sendTrigger: async () => {},
  sendPush: async () => {},
};

// Fans out whatever of these types is still pending, as if its time had come.
async function fire(...types: NotificationType[]) {
  const pending = await prisma.notificationTrigger.findMany({
    where: { type: { in: types }, firedAt: null, withdrawnAt: null },
  });
  for (const t of pending)
    await fanOut(
      {
        triggerId: t.id,
        generation: t.generation,
        fireAt: t.fireAt.toISOString(),
      },
      transport,
      t.fireAt
    );
}

const told = async (type: NotificationType) =>
  (
    await prisma.notification.findMany({
      where: { type },
      select: { userId: true },
      orderBy: { userId: "asc" },
    })
  ).map((n) => n.userId);

async function publish(over: Partial<CreateEventInput> = {}) {
  const result = await createEvent(input(over), admin());
  if (!("id" in result)) throw new Error(JSON.stringify(result));
  return result.id;
}

async function save(id: string, over: Partial<CreateEventInput> = {}) {
  expect(await saveEvent(id, input(over), admin())).toEqual({});
}

// An Event whose Audience is u1 and u2, and the admin who edits it.
async function withAudience(id: string) {
  for (const userId of ["u1", "u2", "admin"]) await attend(id, userId);
  return id;
}

beforeEach(async () => {
  await Promise.all(["admin", "u1", "u2"].map((id) => makeUser(id)));
  await makeChurch("c1");
});

describe("EVENT_CHANGED", () => {
  const changed = (id: string) =>
    prisma.notificationTrigger.findUnique({
      where: { type_key: { type: "EVENT_CHANGED", key: `changed:${id}` } },
    });

  it("moving a published Event's time tells its Audience once", async () => {
    const id = await withAudience(await publish());

    const before = Date.now();
    await save(id, { datetimeISO: LATER });
    const first = await changed(id);
    expect(first?.fireAt.getTime()).toBeGreaterThanOrEqual(before + 600_000);
    await save(id, {
      datetimeISO: "2030-06-01T12:00:00.000Z",
      location: "St. Mark Hall",
    });
    await fire("EVENT_CHANGED");

    expect(await told("EVENT_CHANGED")).toEqual(["u1", "u2"]);
    const note = await prisma.notification.findFirstOrThrow({
      where: { type: "EVENT_CHANGED" },
    });
    expect(note.data).toEqual({
      eventId: id,
      eventTitle: "Youth Night",
      time: {
        datetime: "2030-06-01T12:00:00.000Z",
        timezone: "Australia/Sydney",
        ends: false,
      },
      location: "St. Mark Hall",
    });
    expect((await changed(id))?.data).toEqual({
      eventId: id,
      before: {
        datetime: START,
        endDatetime: "2030-06-01T12:00:00.000Z",
        timezone: "Australia/Sydney",
        location: "Main Hall",
      },
    });
  });

  it("moving only the end says when it now ends", async () => {
    const id = await withAudience(await publish());

    await save(id, { endDatetimeISO: "2030-06-01T13:00:00.000Z" });
    await fire("EVENT_CHANGED");

    const note = await prisma.notification.findFirstOrThrow({
      where: { type: "EVENT_CHANGED" },
    });
    expect(note.data).toMatchObject({
      time: { datetime: "2030-06-01T13:00:00.000Z", ends: true },
      location: null,
    });
  });

  it("an edit put back inside the window says nothing", async () => {
    const id = await withAudience(await publish());

    await save(id, { location: "St. Mark Hall" });
    await save(id);
    await fire("EVENT_CHANGED");

    expect(await told("EVENT_CHANGED")).toEqual([]);
  });

  it("a description edit says nothing", async () => {
    const id = await withAudience(await publish());

    await save(id, { description: "Bring a friend" });

    expect(await changed(id)).toBeNull();
  });

  it("editing a draft says nothing, nor does publishing it", async () => {
    const id = await publish({ isDraft: true });

    await save(id, { isDraft: true, datetimeISO: LATER });
    await save(id, { isDraft: false, location: "St. Mark Hall" });

    expect(await changed(id)).toBeNull();
  });

  it("editing a cancelled Event says nothing", async () => {
    const id = await withAudience(await publish());
    await cancelEvent(id, "Rain", admin());

    await save(id, { datetimeISO: LATER });

    expect(await changed(id)).toBeNull();
  });

  it("says nothing once the Event is cancelled inside the window", async () => {
    const id = await withAudience(await publish());

    await save(id, { datetimeISO: LATER });
    await cancelEvent(id, "Rain", admin());
    await fire("EVENT_CHANGED");

    expect(await told("EVENT_CHANGED")).toEqual([]);
  });

  it("the editor is not told", async () => {
    const id = await withAudience(await publish());

    await save(id, { location: "St. Mark Hall" });
    await fire("EVENT_CHANGED");

    expect(await told("EVENT_CHANGED")).toEqual(["u1", "u2"]);
  });
});

describe("EVENT_BACK_ON", () => {
  it("back on after the cancellation was sent", async () => {
    const id = await withAudience(await publish());
    await cancelEvent(id, "Rain", admin());
    await fire("EVENT_CANCELLED");

    await uncancelEvent(id, admin());
    await fire("EVENT_BACK_ON");

    expect(await told("EVENT_BACK_ON")).toEqual(["u1", "u2"]);
  });

  it("back on while the cancellation is still being sent", async () => {
    const id = await withAudience(await publish());
    await cancelEvent(id, "Rain", admin());

    // Holds the cancel notice as a fan-out does: locked, fired, uncommitted.
    let uncancelling!: ReturnType<typeof uncancelEvent>;
    await prisma.$transaction(async (tx) => {
      await tx.notificationTrigger.update({
        where: {
          type_key: { type: "EVENT_CANCELLED", key: `cancelled:${id}` },
        },
        data: { firedAt: new Date() },
      });
      uncancelling = uncancelEvent(id, admin());
      // Long enough for the uncancel to reach the row and wait for it.
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect(await uncancelling).toEqual({});
    await fire("EVENT_BACK_ON");

    expect(await told("EVENT_BACK_ON")).toEqual(["u1", "u2"]);
  });

  it("uncancelled before the cancellation was sent says nothing", async () => {
    const id = await withAudience(await publish());

    await cancelEvent(id, "Rain", admin());
    await uncancelEvent(id, admin());
    await fire("EVENT_CANCELLED", "EVENT_BACK_ON");

    expect(await told("EVENT_CANCELLED")).toEqual([]);
    expect(await told("EVENT_BACK_ON")).toEqual([]);
  });

  it("cancel, uncancel, cancel: only cancelled", async () => {
    const id = await withAudience(await publish());
    await cancelEvent(id, "Rain", admin());
    await fire("EVENT_CANCELLED");

    await uncancelEvent(id, admin());
    await cancelEvent(id, "Snow", admin());
    await fire("EVENT_CANCELLED", "EVENT_BACK_ON");

    expect(await told("EVENT_BACK_ON")).toEqual([]);
    // The first cancellation, and the second.
    expect(await told("EVENT_CANCELLED")).toEqual(["u1", "u1", "u2", "u2"]);
  });
});
