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
import { dispatchPending } from "@/domains/notifications/dispatch";
import { fanOut } from "@/domains/notifications/fan-out";
import { definitionOf } from "@/domains/notifications/registry";
import type { Transport } from "@/domains/notifications/transport";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeEvent,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import type { CreateEventInput } from "../validations/event";
import {
  attendEvent,
  cancelEvent,
  createEvent,
  deleteEvent,
  saveEvent,
  saveEventForUser,
  unattendEvent,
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

  it("a new title from another timezone moves nothing", async () => {
    const id = await withAudience(await publish());

    await save(id, { title: "Youth Evening", timezone: "Australia/Perth" });

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id } })
    ).toMatchObject({ title: "Youth Evening", timezone: "Australia/Sydney" });
    expect(await changed(id)).toBeNull();
  });

  it("takes the timezone new times are given in", async () => {
    const id = await withAudience(await publish());

    await save(id, { datetimeISO: LATER, timezone: "Australia/Perth" });

    expect(
      await prisma.event.findUniqueOrThrow({ where: { id } })
    ).toMatchObject({ timezone: "Australia/Perth" });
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

describe("EVENT_CANCELLED", () => {
  // Nobody has heard of a draft, so there is nothing to call off.
  it("a draft can't be cancelled, only deleted", async () => {
    await makeEvent({ id: "draft", churchId: "c1", isDraft: true });

    expect(await cancelEvent("draft", "Rain", admin())).toEqual({
      error: "A draft can't be cancelled. Delete it instead.",
    });

    expect(
      await prisma.event.findUnique({ where: { id: "draft" } })
    ).toMatchObject({ cancelledAt: null, cancellationReason: null });
    expect(await triggerOf("EVENT_CANCELLED", "cancelled:draft")).toBeNull();
  });

  it("a cancellation recorded for a draft says nothing", async () => {
    await makeEvent({ id: "draft", churchId: "c1", isDraft: true });

    expect(
      await definitionOf("EVENT_CANCELLED").snapshotFor(prisma, {
        eventId: "draft",
      })
    ).toBeNull();
  });
});

describe("a draft session cancelled before that was refused", () => {
  beforeEach(async () => {
    await makeSeries("s1", "c1");
    await follow("s1", "u1");
    await makeEvent({
      id: "draft",
      churchId: "c1",
      seriesId: "s1",
      isDraft: true,
      datetime: new Date(START),
      cancelledAt: new Date(),
    });
  });

  it("can't be published, so nobody hears of a new session", async () => {
    expect(
      await saveEvent("draft", { ...input(), isDraft: false }, admin())
    ).toEqual({ error: "This event has been cancelled." });
    await fire("NEW_SERIES_SESSION");

    expect(
      await prisma.event.findUnique({ where: { id: "draft" } })
    ).toMatchObject({ isDraft: true });
    expect(await told("NEW_SERIES_SESSION")).toEqual([]);
  });

  it("can be un-cancelled, then published", async () => {
    expect(await uncancelEvent("draft", admin())).toEqual({});
    await save("draft", { isDraft: false });
    await fire("NEW_SERIES_SESSION");

    expect(await told("NEW_SERIES_SESSION")).toEqual(["u1"]);
  });
});

it("a cancelled session is not announced as new", async () => {
  await makeSeries("s1", "c1");
  await makeEvent({
    id: "e1",
    churchId: "c1",
    seriesId: "s1",
    datetime: new Date(START),
    cancelledAt: new Date(),
  });

  expect(
    await definitionOf("NEW_SERIES_SESSION").snapshotFor(prisma, {
      seriesId: "s1",
      eventId: "e1",
    })
  ).toBeNull();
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

describe("CHURCH_NEW_EVENTS", () => {
  const followers = () =>
    prisma.churchFollower.createMany({
      data: ["u1", "u2", "admin"].map((userId) => ({
        churchId: "c1",
        userId,
      })),
    });
  const pending = () => triggerOf("CHURCH_NEW_EVENTS", "church-new:c1");
  const notes = () =>
    prisma.notification.findMany({
      where: { type: "CHURCH_NEW_EVENTS", userId: "u1" },
    });
  const publishedAt = async (id: string) =>
    (await prisma.event.findUniqueOrThrow({ where: { id } })).publishedAt;

  beforeEach(followers);

  it("two Events published at a Church inside two hours make one notice", async () => {
    const before = Date.now();
    const first = await publish();
    const window = await pending();
    expect(window?.fireAt.getTime()).toBeGreaterThanOrEqual(before + 7_200_000);
    const second = await publish({ title: "Bible Night", isDraft: true });
    expect(await publishedAt(second)).toBeNull();
    await save(second, { title: "Bible Night", isDraft: false });
    expect((await pending())?.fireAt).toEqual(window?.fireAt);
    await fire("CHURCH_NEW_EVENTS");

    expect(await told("CHURCH_NEW_EVENTS")).toEqual(["u1", "u2"]);
    const [note] = await notes();
    const event = {
      datetime: START,
      timezone: "Australia/Sydney",
      newSeries: null,
    };
    expect(note!.data).toEqual({
      churchId: "c1",
      churchName: "Church c1",
      events: [
        { id: first, title: "Youth Night", ...event },
        { id: second, title: "Bible Night", ...event },
      ],
    });
  });

  it("a later save leaves publishedAt alone", async () => {
    const id = await publish();
    const first = await publishedAt(id);
    expect(first).toBeInstanceOf(Date);

    await save(id, { location: "St. Mark Hall" });

    expect(await publishedAt(id)).toEqual(first);
  });

  it("a Series' second session is left out; its first reads as a new series", async () => {
    await makeSeries("s1", "c1");
    const first = await publish({ seriesId: "s1" });
    await publish({ seriesId: "s1" });
    await fire("CHURCH_NEW_EVENTS");

    const [note] = await notes();
    expect(note!.data).toMatchObject({
      events: [{ id: first, newSeries: { id: "s1", title: "Series s1" } }],
    });
    expect((note!.data as { events: unknown[] }).events).toHaveLength(1);

    // A session published after the notice went out is no news to the Church.
    await publish({ seriesId: "s1" });
    await fire("CHURCH_NEW_EVENTS");

    expect(await notes()).toHaveLength(1);
  });

  it("a new Series whose first session is cancelled is announced by the next", async () => {
    await makeSeries("s1", "c1");
    const first = await publish({ seriesId: "s1" });
    const second = await publish({ seriesId: "s1" });
    await cancelEvent(first, "Rain", admin());
    await fire("CHURCH_NEW_EVENTS");

    const [note] = await notes();
    expect(note!.data).toMatchObject({
      events: [{ id: second, newSeries: { id: "s1", title: "Series s1" } }],
    });
  });

  it("an announced Series isn't announced again when its first session is cancelled", async () => {
    await makeSeries("s1", "c1");
    const first = await publish({ seriesId: "s1" });
    await fire("CHURCH_NEW_EVENTS");
    await publish({ seriesId: "s1" });
    await cancelEvent(first, "Rain", admin());
    await fire("CHURCH_NEW_EVENTS");

    expect(await notes()).toHaveLength(1);
  });

  it("an Event cancelled before the window closes is left out", async () => {
    const cancelled = await publish();
    const kept = await publish({ title: "Bible Night" });
    await cancelEvent(cancelled, "Rain", admin());
    await fire("CHURCH_NEW_EVENTS");

    const [note] = await notes();
    expect(note!.data).toMatchObject({ events: [{ id: kept }] });
    expect((note!.data as { events: unknown[] }).events).toHaveLength(1);
  });

  it("says nothing when every new Event is cancelled", async () => {
    await cancelEvent(await publish(), "Rain", admin());
    await fire("CHURCH_NEW_EVENTS");

    expect(await told("CHURCH_NEW_EVENTS")).toEqual([]);
  });

  it("the publisher is not told", async () => {
    await publish();
    await fire("CHURCH_NEW_EVENTS");

    expect(await told("CHURCH_NEW_EVENTS")).toEqual(["u1", "u2"]);
  });
});

describe("EVENT_REGISTRATIONS", () => {
  const NAMES = {
    u1: "Mark Girgis",
    u2: "Sara Hanna",
    u3: "Peter Saad",
  };

  const pending = () => triggerOf("EVENT_REGISTRATIONS", "registrations:r1");
  const notes = () =>
    prisma.notification.findMany({
      where: { type: "EVENT_REGISTRATIONS" },
      orderBy: { createdAt: "asc" },
    });
  const join = async (userId: string) =>
    expect(await attendEvent("r1", {}, as(userId))).toEqual({});

  beforeEach(async () => {
    await makeUser("u3");
    await makeUser("lead");
    for (const [id, name] of Object.entries(NAMES))
      await prisma.user.update({ where: { id }, data: { name } });
    await makeEvent({
      id: "r1",
      churchId: "c1",
      title: "Youth Night",
      datetime: new Date(START),
      requiresRegistration: true,
    });
    await prisma.grant.create({
      data: { userId: "lead", eventId: "r1", role: "EVENT_HELPER" },
    });
  });

  it("three joins in an hour make one notice to the Event's team", async () => {
    const before = Date.now();
    await join("u1");
    const window = await pending();
    expect(window?.fireAt.getTime()).toBeGreaterThanOrEqual(before + 3_600_000);
    await join("u2");
    await join("u3");
    expect((await pending())?.fireAt).toEqual(window?.fireAt);
    await fire("EVENT_REGISTRATIONS");

    expect(await told("EVENT_REGISTRATIONS")).toEqual(["lead"]);
    const [note] = await notes();
    expect(note!.data).toEqual({
      eventId: "r1",
      eventTitle: "Youth Night",
      joined: ["Mark Girgis", "Sara Hanna"],
      joinedCount: 3,
      goingCount: 3,
    });
  });

  it("the next window counts only those who joined since the last", async () => {
    await join("u1");
    await fire("EVENT_REGISTRATIONS");
    await prisma.user.update({ where: { id: "u2" }, data: { name: null } });
    await join("u2");
    // Changing a registration is not joining again.
    await join("u1");
    await fire("EVENT_REGISTRATIONS");

    const [, second] = await notes();
    expect(second!.data).toMatchObject({
      joined: ["Someone"],
      joinedCount: 1,
      goingCount: 2,
    });
  });

  it("changing a registration says nothing", async () => {
    await attend("r1", "u1");

    await join("u1");

    expect(await pending()).toBeNull();
  });

  it("a runner who joins last still hears about the others", async () => {
    await join("u1");
    await join("u2");
    await join("lead");
    await fire("EVENT_REGISTRATIONS");

    expect(await told("EVENT_REGISTRATIONS")).toEqual(["lead"]);
    const [note] = await notes();
    const { render, snapshot } = definitionOf("EVENT_REGISTRATIONS");
    expect(render(snapshot.parse(note!.data)).body).toBe(
      "Mark Girgis and 2 others registered · 3 going"
    );
  });

  it("a runner who is the only one to join hears nothing", async () => {
    await join("lead");
    await fire("EVENT_REGISTRATIONS");

    expect(await told("EVENT_REGISTRATIONS")).toEqual([]);
  });

  it("says nothing once the Event is cancelled inside the window", async () => {
    await join("u1");
    expect(await cancelEvent("r1", "Rain", admin())).toEqual({});
    await fire("EVENT_REGISTRATIONS");

    expect(await told("EVENT_REGISTRATIONS")).toEqual([]);
  });

  it("join then leave inside the window says nothing", async () => {
    await join("u1");
    expect(await unattendEvent("r1", as("u1"))).toEqual({});
    await fire("EVENT_REGISTRATIONS");

    expect(await told("EVENT_REGISTRATIONS")).toEqual([]);
  });
});
describe("NUDGE_SAVED_NOT_JOINED", () => {
  const DAY = 24 * 3_600_000;
  const registering = { requiresRegistration: true };
  const pending = (id: string) =>
    triggerOf("NUDGE_SAVED_NOT_JOINED", `saved-nudge:${id}`);
  const recorded = async (id: string) => {
    const row = await pending(id);
    if (!row) throw new Error("No nudge recorded");
    return row;
  };
  const savers = async (id: string) => {
    for (const userId of ["u1", "u2"])
      expect(await saveEventForUser(id, as(userId))).toEqual({});
    return id;
  };

  it("savers who haven't registered hear the day before", async () => {
    const id = await savers(await publish(registering));

    expect((await pending(id))?.fireAt).toEqual(
      new Date(Date.parse(START) - DAY)
    );
    await fire("NUDGE_SAVED_NOT_JOINED");

    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual(["u1", "u2"]);
    const note = await prisma.notification.findFirstOrThrow({
      where: { type: "NUDGE_SAVED_NOT_JOINED" },
    });
    expect(note.data).toEqual({
      eventId: id,
      eventTitle: "Youth Night",
      eventDatetime: START,
      timezone: "Australia/Sydney",
    });
  });

  it("those who registered don't", async () => {
    const id = await savers(await publish(registering));
    await attend(id, "u1");
    await fire("NUDGE_SAVED_NOT_JOINED");

    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual(["u2"]);
  });

  it("a full Event nudges nobody", async () => {
    const id = await savers(await publish({ ...registering, capacity: 1 }));
    await attend(id, "admin");
    await fire("NUDGE_SAVED_NOT_JOINED");

    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual([]);
  });

  it("Events without registration never nudge", async () => {
    const id = await savers(await publish());

    await save(id, { location: "St. Mark Hall" });

    expect(await pending(id)).toBeNull();
  });

  it("nor does a draft, until it is published", async () => {
    const id = await publish({ ...registering, isDraft: true });
    expect(await pending(id)).toBeNull();

    await save(id, { ...registering, isDraft: false });

    expect((await pending(id))?.withdrawnAt).toBeNull();
  });

  it("an Event starting within a day never nudges", async () => {
    const soon = new Date(Date.now() + DAY / 2).toISOString();
    const id = await publish({ ...registering, datetimeISO: soon });

    expect(await pending(id)).toBeNull();
  });

  it("a rescheduled Event's nudge moves with it", async () => {
    const id = await savers(await publish(registering));
    const old = await recorded(id);
    const moved = "2030-06-03T10:00:00.000Z";

    await save(id, { ...registering, datetimeISO: moved });
    const stale = await fanOut(
      {
        triggerId: old.id,
        generation: old.generation,
        fireAt: old.fireAt.toISOString(),
      },
      transport,
      old.fireAt
    );

    expect(stale).toEqual({ notified: 0 });
    expect((await pending(id))?.fireAt).toEqual(
      new Date(Date.parse(moved) - DAY)
    );
    await fire("NUDGE_SAVED_NOT_JOINED");
    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual(["u1", "u2"]);
  });

  it("a trigger for a start the Event no longer has reaches nobody", async () => {
    const id = await savers(await publish(registering));
    const recipients = (eventDatetime: string) =>
      definitionOf("NUDGE_SAVED_NOT_JOINED").recipients(prisma, {
        key: `saved-nudge:${id}`,
        data: { eventId: id, eventDatetime },
        fireAt: new Date(),
      });

    expect((await recipients(START)).sort()).toEqual(["u1", "u2"]);
    expect(await recipients(LATER)).toEqual([]);
  });

  it("is withdrawn when the start moves within a day", async () => {
    const id = await savers(await publish(registering));
    const soon = new Date(Date.now() + DAY / 2).toISOString();

    await save(id, { ...registering, datetimeISO: soon });
    await fire("NUDGE_SAVED_NOT_JOINED");

    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual([]);
  });

  it("is withdrawn when registration is turned off", async () => {
    const id = await savers(await publish(registering));

    await save(id, { requiresRegistration: false });

    expect((await pending(id))?.withdrawnAt).toBeInstanceOf(Date);
  });

  it("is withdrawn on cancel and recorded again on uncancel", async () => {
    const id = await savers(await publish(registering));

    await cancelEvent(id, "Rain", admin());
    expect((await pending(id))?.withdrawnAt).toBeInstanceOf(Date);
    await uncancelEvent(id, admin());

    expect((await pending(id))?.withdrawnAt).toBeNull();
  });

  it("is sent once for a start, however often the Event is saved", async () => {
    const id = await savers(await publish(registering));
    await fire("NUDGE_SAVED_NOT_JOINED");

    await save(id, { ...registering, location: "St. Mark Hall" });
    await cancelEvent(id, "Rain", admin());
    await uncancelEvent(id, admin());
    await fire("NUDGE_SAVED_NOT_JOINED");

    expect(await told("NUDGE_SAVED_NOT_JOINED")).toEqual(["u1", "u2"]);
  });
});

describe("NUDGE_DRAFT_UNPUBLISHED", () => {
  const THREE_DAYS = 3 * 24 * 3_600_000;
  const pending = (id: string) =>
    triggerOf("NUDGE_DRAFT_UNPUBLISHED", `draft-nudge:${id}`);
  const dueAt = async (id: string) => {
    const row = await pending(id);
    if (!row) throw new Error("No nudge recorded");
    return row.fireAt.getTime();
  };
  const draft = (over: Partial<CreateEventInput> = {}) =>
    publish({ ...over, isDraft: true });

  // Twenty past an hour, so saves a minute apart stay inside it.
  const HOUR = 3_600_000;
  const NOW = Math.floor(Date.now() / HOUR) * HOUR + HOUR / 3;
  const clockAt = (time: number) =>
    jest.spyOn(Date, "now").mockReturnValue(time);

  afterEach(() => jest.restoreAllMocks());

  // Who may still edit is read from the Grants held when the nudge fires.
  beforeEach(async () => {
    await prisma.grant.create({
      data: { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
    });
  });

  it("a draft untouched for three days nudges its creator", async () => {
    clockAt(NOW);
    const id = await draft();

    // Rounded up to the hour.
    expect(await dueAt(id)).toBe(NOW + THREE_DAYS + (HOUR * 2) / 3);
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    expect(await told("NUDGE_DRAFT_UNPUBLISHED")).toEqual(["admin"]);
    const note = await prisma.notification.findFirstOrThrow({
      where: { type: "NUDGE_DRAFT_UNPUBLISHED" },
    });
    expect(note.data).toEqual({ eventId: id, eventTitle: "Youth Night" });
  });

  it("names a draft that has no title yet", async () => {
    await draft({ title: "" });
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    const note = await prisma.notification.findFirstOrThrow({
      where: { type: "NUDGE_DRAFT_UNPUBLISHED" },
    });
    expect(note.data).toMatchObject({ eventTitle: "Untitled event" });
  });

  it("saving again later pushes the nudge back", async () => {
    clockAt(NOW);
    const id = await draft();
    const first = await dueAt(id);

    clockAt(NOW + HOUR);
    await save(id, { isDraft: true });

    expect(await dueAt(id)).toBe(first + HOUR);
  });

  // Auto-save saves every pause in typing, and must not queue a message each.
  it("saves close together keep the queue message already standing", async () => {
    clockAt(NOW);
    const id = await draft();
    await dispatchPending(transport, new Date(NOW));
    const queued = await pending(id);
    expect(queued?.enqueuedAt).not.toBeNull();

    clockAt(NOW + 60_000);
    await save(id, { isDraft: true });

    expect(await pending(id)).toMatchObject({
      enqueuedAt: queued?.enqueuedAt,
      fireAt: queued?.fireAt,
    });
  });

  it("publishing or deleting the draft cancels the nudge", async () => {
    const published = await draft();
    const deleted = await draft();

    await save(published, { isDraft: false });
    expect(await deleteEvent(deleted, admin())).toEqual({});
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    expect((await pending(published))?.withdrawnAt).toBeInstanceOf(Date);
    expect((await pending(deleted))?.withdrawnAt).toBeInstanceOf(Date);
    expect(await told("NUDGE_DRAFT_UNPUBLISHED")).toEqual([]);
  });

  it("a cancelled draft says nothing", async () => {
    const id = await draft();

    await prisma.event.update({
      where: { id },
      data: { cancelledAt: new Date() },
    });
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    expect(await told("NUDGE_DRAFT_UNPUBLISHED")).toEqual([]);
  });

  it("a draft in a removed Series says nothing", async () => {
    await makeSeries("s1", "c1");
    await draft({ seriesId: "s1" });

    await prisma.series.update({
      where: { id: "s1" },
      data: { removedAt: new Date() },
    });
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    expect(await told("NUDGE_DRAFT_UNPUBLISHED")).toEqual([]);
  });

  it("a creator who can no longer edit it hears nothing", async () => {
    await draft();

    await prisma.grant.deleteMany({ where: { userId: "admin" } });
    await fire("NUDGE_DRAFT_UNPUBLISHED");

    expect(await told("NUDGE_DRAFT_UNPUBLISHED")).toEqual([]);
  });

  it("a published Event never has one", async () => {
    const id = await publish();

    await save(id, { location: "St. Mark Hall" });

    expect(await pending(id)).toBeNull();
  });
});
