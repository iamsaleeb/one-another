jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import type { NotificationType } from "@prisma/client";
import { prisma, type Db } from "@/lib/db";
import { fanOut } from "@/domains/notifications/fan-out";
import { trigger } from "@/domains/notifications/triggers";
import { REMOVED } from "../lib/visibility";
import { grant, requestAccess } from "@/domains/roles/access";
import {
  createSeries,
  deleteSeries,
  followSeries,
  removeSeries,
  restoreSeries,
  saveSeries,
} from "@/domains/series/lifecycle";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeUser,
  triggerOf,
} from "@/test/db/factories";
import {
  attendEvent,
  cancelEvent,
  createEvent,
  deleteEvent,
  removeEvent,
  restoreEvent,
  saveEvent,
  saveEventForUser,
  unattendEvent,
  uncancelEvent,
  unsaveEventForUser,
} from "../lifecycle";
import type { CreateEventInput } from "../validations/event";

// Removing an Event or a Series (see GLOSSARY: Removed), and putting it back.

const START = "2030-06-01T10:00:00.000Z";
const LATER = "2030-06-01T14:00:00.000Z";
const REASON = "Not a real event";

function input(over: Partial<CreateEventInput> = {}): CreateEventInput {
  return {
    title: "Youth Night",
    date: "2030-06-01",
    time: "10:00",
    datetimeISO: START,
    endDate: "2030-06-01",
    endTime: "18:00",
    endDatetimeISO: "2030-06-01T18:00:00.000Z",
    location: "Main Hall",
    category: "YOUTH_MEETING",
    description: "Weekly",
    churchId: "c1",
    requiresRegistration: true,
    questions: [],
    ...over,
  };
}

const seriesInput = {
  name: "Weekly Youth",
  description: "Every week",
  cadence: "WEEKLY",
  location: "Main Hall",
  category: "YOUTH_MEETING",
} as const;

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });
const manager = () =>
  as("manager", { church: [{ churchId: "c1", role: "CHURCH_TEAM" }] });

type Transition = Awaited<ReturnType<typeof removeEvent>>;

// As the moderation module will: one transaction, then what follows it.
async function run(change: (tx: Db) => Promise<Transition>) {
  const result = await prisma.$transaction(change);
  if ("error" in result) return result;
  result();
  return {};
}
const removal = { reason: REASON, byId: "root" };
const remove = (id: string) => run((tx) => removeEvent(tx, id, removal));
const restore = (id: string) => run((tx) => restoreEvent(tx, id));
const removeS = (id: string) => run((tx) => removeSeries(tx, id, removal));
const restoreS = (id: string) => run((tx) => restoreSeries(tx, id));

async function made(result: Promise<object>): Promise<string> {
  const r = (await result) as { id?: string };
  if (!r.id) throw new Error(JSON.stringify(r));
  return r.id;
}

async function live(type: NotificationType, key: string) {
  const t = await triggerOf(type, key);
  return !!t && t.withdrawnAt === null;
}
const reminders = (id: string) =>
  prisma.notificationTrigger.count({
    where: {
      type: "EVENT_REMINDER",
      key: { startsWith: `${id}:` },
      withdrawnAt: null,
    },
  });

// Sends one occurrence as if its time had come.
async function send(type: NotificationType, key: string) {
  const t = await triggerOf(type, key);
  if (!t) throw new Error(`No ${type} ${key}`);
  await fanOut(
    {
      triggerId: t.id,
      generation: t.generation,
      fireAt: t.fireAt.toISOString(),
    },
    undefined,
    new Date(Math.max(t.fireAt.getTime(), Date.now()))
  );
}
const toldOf = (type: NotificationType) =>
  prisma.notification
    .findMany({ where: { type }, orderBy: { userId: "asc" } })
    .then((rows) => rows.map((n) => n.userId));

const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

let e1: string;

beforeEach(async () => {
  for (const id of ["root", "admin", "manager", "u1", "u2"]) await makeUser(id);
  await makeChurch("c1");
  await prisma.grant.create({
    data: { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
  });
  e1 = await made(createEvent(input(), manager()));
  await attend(e1, "u1");
  (updateTag as jest.Mock).mockClear();
});

describe("removing an Event", () => {
  it("keeps who, when and why", async () => {
    expect(await remove(e1)).toEqual({});
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: e1 } })
    ).toMatchObject({
      removedAt: expect.any(Date),
      removedById: "root",
      removalReason: REASON,
      cancelledAt: null,
      isDraft: false,
    });
  });

  it("withdraws all that was still to be said about it", async () => {
    await saveEvent(e1, input({ datetimeISO: LATER, time: "14:00" }), admin());
    await prisma.$transaction((tx) =>
      trigger(tx, {
        type: "EVENT_BACK_ON",
        key: `back-on:${e1}`,
        data: { eventId: e1 },
      })
    );
    await attendEvent(e1, {}, as("u2"));
    const said: Array<[NotificationType, string]> = [
      ["NUDGE_SAVED_NOT_JOINED", `saved-nudge:${e1}`],
      ["EVENT_CHANGED", `changed:${e1}`],
      ["EVENT_BACK_ON", `back-on:${e1}`],
      ["EVENT_REGISTRATIONS", `registrations:${e1}`],
    ];
    expect(await reminders(e1)).toBe(4);
    for (const [type, key] of said) expect(await live(type, key)).toBe(true);

    await remove(e1);

    expect(await reminders(e1)).toBe(0);
    for (const [type, key] of said) expect(await live(type, key)).toBe(false);
  });

  it("tells those who run it, not its Audience", async () => {
    await remove(e1);
    await send("CONTENT_REMOVED", `removed:EVENT:${e1}`);
    expect(await toldOf("CONTENT_REMOVED")).toEqual(["manager"]);
    expect(await prisma.notification.count({ where: { userId: "u1" } })).toBe(
      0
    );
  });

  it("tells its Church's admins when all it has is a Helper, who can't open it", async () => {
    await prisma.grant.deleteMany({ where: { eventId: e1 } });
    await prisma.grant.create({
      data: { userId: "u2", eventId: e1, role: "EVENT_HELPER" },
    });
    await remove(e1);
    await send("CONTENT_REMOVED", `removed:EVENT:${e1}`);
    expect(await toldOf("CONTENT_REMOVED")).toEqual(["admin"]);
  });

  it("still tells its Audience of a cancellation made just before", async () => {
    expect(await cancelEvent(e1, "Called off", admin())).toEqual({});
    await remove(e1);
    expect(await live("EVENT_CANCELLED", `cancelled:${e1}`)).toBe(true);
    await send("EVENT_CANCELLED", `cancelled:${e1}`);
    expect(await toldOf("EVENT_CANCELLED")).toEqual(["u1"]);
  });

  it("leaves it out of its Church's news", async () => {
    await prisma.churchFollower.create({
      data: { churchId: "c1", userId: "u2" },
    });
    await made(createEvent(input({ title: "Bible Night" }), manager()));
    await remove(e1);
    await send("CHURCH_NEW_EVENTS", "church-new:c1");
    const [news] = await prisma.notification.findMany({
      where: { type: "CHURCH_NEW_EVENTS" },
    });
    const { events } = news!.data as { events: Array<{ title: string }> };
    expect(events.map((e) => e.title)).toEqual(["Bible Night"]);
  });

  it("says nothing of a Church whose only new Event was removed", async () => {
    await prisma.churchFollower.create({
      data: { churchId: "c1", userId: "u2" },
    });
    await remove(e1);
    await send("CHURCH_NEW_EVENTS", "church-new:c1");
    expect(await toldOf("CHURCH_NEW_EVENTS")).toEqual([]);
  });

  it("refuses every change by those who run it", async () => {
    await remove(e1);
    const refused = { error: REMOVED };
    expect(await saveEvent(e1, input(), admin())).toEqual(refused);
    expect(await cancelEvent(e1, "x", admin())).toEqual(refused);
    expect(await uncancelEvent(e1, admin())).toEqual(refused);
    expect(await deleteEvent(e1, admin())).toEqual(refused);
    expect(
      await grant({ type: "EVENT", id: e1 }, "u2", "EVENT_EDITOR", admin())
    ).toEqual(refused);
  });

  it("tells an outsider no more than before", async () => {
    await remove(e1);
    expect(await cancelEvent(e1, "x", as("u2"))).toEqual({
      error: "Unauthorised.",
    });
  });

  it("can't be joined, saved or asked about, only left", async () => {
    await saveEventForUser(e1, as("u1"));
    await remove(e1);
    const gone = { error: "Event not found." };
    expect(await attendEvent(e1, {}, as("u2"))).toEqual(gone);
    expect(await saveEventForUser(e1, as("u2"))).toEqual(gone);
    expect(
      await requestAccess({ type: "EVENT", id: e1 }, undefined, as("u2"))
    ).toEqual({ error: "Resource not found." });
    expect(await unattendEvent(e1, as("u1"))).toEqual({});
    expect(await unsaveEventForUser(e1, as("u1"))).toEqual({});
  });

  it("refuses a second removal, a draft and an unknown id", async () => {
    const draft = await made(
      createEvent({ ...input(), isDraft: true }, manager())
    );
    await remove(e1);
    expect(await remove(e1)).toEqual({
      error: "This has already been removed.",
    });
    expect(await remove(draft)).toEqual({ error: "Event not found." });
    expect(await remove("nope")).toEqual({ error: "Event not found." });
  });

  it("refreshes every page that showed it", async () => {
    await remove(e1);
    expect(staleTags()).toEqual(
      expect.arrayContaining([
        `event-${e1}`,
        "events-list",
        "churches",
        "church-c1",
        "sitemap",
      ])
    );
  });
});

describe("restoring an Event", () => {
  it("brings back its reminders and repeats nothing else", async () => {
    await saveEvent(e1, input({ datetimeISO: LATER, time: "14:00" }), admin());
    await remove(e1);
    expect(await restore(e1)).toEqual({});

    expect(await reminders(e1)).toBe(4);
    expect(await live("NUDGE_SAVED_NOT_JOINED", `saved-nudge:${e1}`)).toBe(
      true
    );
    expect(await live("CONTENT_REMOVED", `removed:EVENT:${e1}`)).toBe(false);
    expect(await live("EVENT_CHANGED", `changed:${e1}`)).toBe(false);
    expect(
      await prisma.event.findUniqueOrThrow({ where: { id: e1 } })
    ).toMatchObject({
      removedAt: null,
      removedById: null,
      removalReason: null,
    });
    expect(await cancelEvent(e1, "x", admin())).toEqual({});
  });

  it("refuses one that wasn't removed", async () => {
    expect(await restore(e1)).toEqual({ error: "This hasn't been removed." });
    expect(await restore("nope")).toEqual({ error: "Event not found." });
  });
});

describe("removing a Series", () => {
  let s1: string;
  let e2: string;
  let e3: string;
  let draft: string;
  const session = (over: Partial<CreateEventInput> = {}) =>
    input({ seriesId: s1, ...over });

  beforeEach(async () => {
    s1 = await made(
      createSeries({ ...seriesInput, churchId: "c1" }, manager())
    );
    e2 = await made(createEvent(session(), admin()));
    e3 = await made(createEvent(session(), admin()));
    draft = await made(createEvent({ ...session(), isDraft: true }, admin()));
    await follow(s1, "u1");
    (updateTag as jest.Mock).mockClear();
  });

  it("takes its sessions with it, and quiets them", async () => {
    expect(await live("NEW_SERIES_SESSION", `${s1}:${e2}`)).toBe(true);
    await removeS(s1);
    for (const id of [e2, e3]) {
      expect(await reminders(id)).toBe(0);
      expect(await live("NEW_SERIES_SESSION", `${s1}:${id}`)).toBe(false);
      expect(await attendEvent(id, {}, as("u2"))).toEqual({
        error: "Event not found.",
      });
    }
    await send("CONTENT_REMOVED", `removed:SERIES:${s1}`);
    expect(await toldOf("CONTENT_REMOVED")).toEqual(["manager"]);
  });

  it("tells its Church's admins when all it has is a Helper", async () => {
    await prisma.grant.deleteMany({ where: { seriesId: s1 } });
    await prisma.grant.create({
      data: { userId: "u2", seriesId: s1, role: "SERIES_HELPER" },
    });
    await removeS(s1);
    await send("CONTENT_REMOVED", `removed:SERIES:${s1}`);
    expect(await toldOf("CONTENT_REMOVED")).toEqual(["admin"]);
  });

  it("freezes it and its sessions", async () => {
    await removeS(s1);
    const refused = { error: REMOVED };
    expect(await saveSeries(s1, seriesInput, admin())).toEqual(refused);
    expect(await deleteSeries(s1, admin())).toEqual(refused);
    expect(await createEvent(session(), admin())).toEqual(refused);
    expect(
      await saveEvent(draft, { ...session(), isDraft: true }, admin())
    ).toEqual(refused);
    expect(await cancelEvent(e2, "x", admin())).toEqual(refused);
    expect(
      await grant({ type: "SERIES", id: s1 }, "u2", "SERIES_EDITOR", admin())
    ).toEqual(refused);
    expect(await followSeries(s1, as("u2"))).toEqual({
      error: "Series not found.",
    });
    expect(
      await requestAccess({ type: "SERIES", id: s1 }, undefined, as("u2"))
    ).toEqual({ error: "Resource not found." });
  });

  it("restores its sessions, but not one removed for itself", async () => {
    await remove(e3);
    await removeS(s1);
    expect(await restoreS(s1)).toEqual({});
    expect(await reminders(e2)).toBe(4);
    expect(await reminders(e3)).toBe(0);
    expect(await live("NEW_SERIES_SESSION", `${s1}:${e2}`)).toBe(false);
    expect(await live("CONTENT_REMOVED", `removed:SERIES:${s1}`)).toBe(false);
    expect(await reminders(draft)).toBe(0);
  });

  it("refuses to remove twice, or restore what wasn't removed", async () => {
    expect(await restoreS(s1)).toEqual({ error: "This hasn't been removed." });
    await removeS(s1);
    expect(await removeS(s1)).toEqual({
      error: "This has already been removed.",
    });
    expect(await removeS("nope")).toEqual({ error: "Series not found." });
  });

  it("refreshes every page that showed it or a session", async () => {
    await removeS(s1);
    expect(staleTags()).toEqual(
      expect.arrayContaining([
        "series",
        `series-${s1}`,
        `event-${e2}`,
        `event-${e3}`,
        "events-list",
        "churches",
        "church-c1",
        "sitemap",
      ])
    );
  });
});
