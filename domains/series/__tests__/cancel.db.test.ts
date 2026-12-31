// Cancelling a Series, bringing it back, and what deleting one refuses,
// against a real database (see Cancelled Series in GLOSSARY.md).
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import {
  attendEvent,
  cancelEvent,
  createEvent,
  saveEvent,
  uncancelEvent,
} from "@/domains/events/lifecycle";
import type { CreateEventInput } from "@/domains/events/validations/event";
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
import {
  cancelSeries,
  deleteSeries,
  followSeries,
  saveSeries,
  uncancelSeries,
  unfollowSeries,
} from "../lifecycle";

const HOUR = 3_600_000;
const from = (hours: number) => {
  const start = Date.now() + hours * HOUR;
  return { datetime: new Date(start), endDatetime: new Date(start + 2 * HOUR) };
};
const EARLIER = new Date("2026-01-01T00:00:00.000Z");
const CANCELLED = { error: "This series has been cancelled." };
const HAS_SESSIONS = {
  error:
    "This series has published sessions, so it can't be deleted. Cancel it instead.",
};

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });
const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

const input = (over: Partial<CreateEventInput> = {}): CreateEventInput => ({
  title: "Session",
  date: "2035-06-01",
  time: "10:00",
  datetimeISO: "2035-06-01T10:00:00.000Z",
  endDate: "2035-06-01",
  endTime: "12:00",
  endDatetimeISO: "2035-06-01T12:00:00.000Z",
  timezone: "Australia/Sydney",
  location: "Hall",
  category: "YOUTH_MEETING",
  description: "Weekly",
  churchId: "c1",
  seriesId: "s1",
  questions: [],
  ...over,
});

const makeSession = (id: string, data: object) =>
  makeEvent({
    id,
    churchId: "c1",
    seriesId: "s1",
    requiresRegistration: true,
    ...data,
  });

const series = () => prisma.series.findUniqueOrThrow({ where: { id: "s1" } });
const event = (id: string) => prisma.event.findUniqueOrThrow({ where: { id } });
const others = () =>
  prisma.event.findMany({
    where: { id: { in: ["live", "ended", "earlier", "draft"] } },
    orderBy: { id: "asc" },
  });

beforeEach(async () => {
  jest.clearAllMocks();
  for (const id of ["admin", "u1", "u2"]) await makeUser(id);
  await makeChurch("c1");
  await makeSeries("s1", "c1");
});

describe("a Series with every kind of session", () => {
  beforeEach(async () => {
    await makeSession("soon", from(48));
    await makeSession("later", from(96));
    await makeSession("live", from(-1));
    await makeSession("ended", from(-72));
    await makeSession("earlier", {
      ...from(48),
      cancelledAt: EARLIER,
      cancellationReason: "Hall closed",
    });
    await makeSession("gone", { ...from(48), removedAt: EARLIER });
    await makeSession("draft", { ...from(48), isDraft: true });
    await follow("s1", "u1");
  });

  it("cancels its upcoming sessions with it, and no others", async () => {
    const before = await others();

    expect(await cancelSeries("s1", "No leader", admin())).toEqual({});

    const { cancelledAt, cancellationReason } = await series();
    expect(cancelledAt).toBeInstanceOf(Date);
    expect(cancellationReason).toBe("No leader");
    for (const id of ["soon", "later", "gone"])
      expect(await event(id)).toMatchObject({
        cancelledAt,
        cancellationReason: "No leader",
      });
    expect(await others()).toEqual(before);
  });

  it("withdraws what was still to be said about them", async () => {
    // Bringing it back once writes the reminders and nudge a save would.
    await cancelSeries("s1", "No leader", admin());
    await uncancelSeries("s1", admin());
    await prisma.notificationTrigger.create({
      data: {
        type: "NEW_SERIES_SESSION",
        key: "s1:soon",
        data: { seriesId: "s1", eventId: "soon" },
        fireAt: new Date(),
      },
    });

    await cancelSeries("s1", "No leader", admin());

    const withdrawn = { withdrawnAt: expect.any(Date) };
    expect(await triggerOf("EVENT_REMINDER", "soon:24")).toMatchObject(
      withdrawn
    );
    expect(
      await triggerOf("NUDGE_SAVED_NOT_JOINED", "saved-nudge:soon")
    ).toMatchObject(withdrawn);
    expect(await triggerOf("NEW_SERIES_SESSION", "s1:soon")).toMatchObject(
      withdrawn
    );
  });

  it("refreshes its sessions, the lists and the sitemap", async () => {
    const tags = [
      "event-soon",
      "events-list",
      "series",
      "series-s1",
      "churches",
      "church-c1",
      "sitemap",
    ];
    await cancelSeries("s1", "No leader", admin());
    expect(staleTags()).toEqual(expect.arrayContaining(tags));

    jest.clearAllMocks();
    await uncancelSeries("s1", admin());
    expect(staleTags()).toEqual(expect.arrayContaining(tags));
  });

  it("takes no change while it is cancelled", async () => {
    await cancelSeries("s1", "No leader", admin());

    expect(await cancelSeries("s1", "Again", admin())).toEqual(CANCELLED);
    expect(
      await saveSeries(
        "s1",
        {
          name: "Renamed",
          description: "",
          cadence: "WEEKLY",
          location: "Hall",
          category: "YOUTH_MEETING",
        },
        admin()
      )
    ).toEqual(CANCELLED);
    expect(await followSeries("s1", as("u2"))).toEqual(CANCELLED);
    for (const isDraft of [true, false])
      expect(await createEvent(input({ isDraft }), admin())).toEqual(CANCELLED);
    expect(
      await saveEvent("draft", input({ isDraft: false }), admin())
    ).toEqual(CANCELLED);
    // Nobody would be told of a session that moved meanwhile.
    expect(
      await saveEvent("soon", input({ location: "Elsewhere" }), admin())
    ).toEqual(CANCELLED);
    expect(await uncancelEvent("soon", admin())).toEqual(CANCELLED);
    expect(await uncancelEvent("earlier", admin())).toEqual(CANCELLED);
    expect(await attendEvent("soon", {}, as("u2"))).toEqual({
      error: "This event has been cancelled.",
    });
  });

  it("keeps its reason on a session, whoever runs that session", async () => {
    await cancelSeries("s1", "No leader", admin());
    const manager = as("u1", {
      event: [{ eventId: "soon", role: "EVENT_MANAGER" }],
    });

    expect(await cancelEvent("soon", "Another reason", manager)).toEqual(
      CANCELLED
    );
    expect((await event("soon")).cancellationReason).toBe("No leader");
  });

  it("still lets go of followers, saves drafts and runs a Live session", async () => {
    await cancelSeries("s1", "No leader", admin());

    expect(await unfollowSeries("s1", as("u1"))).toEqual({});
    expect(await saveEvent("draft", input({ isDraft: true }), admin())).toEqual(
      {}
    );
    expect(await attendEvent("live", {}, as("u2"))).toEqual({});
  });

  it("comes back with the sessions cancelled with it", async () => {
    await attend("soon", "u2");
    await cancelSeries("s1", "No leader", admin());

    expect(await uncancelSeries("s1", admin())).toEqual({});

    const active = { cancelledAt: null, cancellationReason: null };
    expect(await series()).toMatchObject(active);
    for (const id of ["soon", "later", "gone"])
      expect(await event(id)).toMatchObject(active);
    expect(await event("earlier")).toMatchObject({
      cancelledAt: EARLIER,
      cancellationReason: "Hall closed",
    });
    expect(await triggerOf("EVENT_REMINDER", "soon:24")).toMatchObject({
      withdrawnAt: null,
    });
    expect(await prisma.eventAttendee.count()).toBe(1);
  });

  it("leaves a session cancelled once its start has passed, even next time", async () => {
    await cancelSeries("s1", "No leader", admin());
    await prisma.event.update({ where: { id: "soon" }, data: from(-1) });

    await uncancelSeries("s1", admin());
    expect((await event("soon")).cancelledAt).not.toBeNull();

    // Moved ahead again only by hand: its cancellation is not this one's.
    await prisma.event.update({ where: { id: "soon" }, data: from(48) });
    await cancelSeries("s1", "Again", admin());
    await uncancelSeries("s1", admin());
    expect((await event("soon")).cancelledAt).not.toBeNull();
    expect((await event("later")).cancelledAt).toBeNull();
  });
});

describe("who may, and when", () => {
  const role = (role: "SERIES_MANAGER" | "SERIES_EDITOR") =>
    as("u1", { series: [{ seriesId: "s1", role }] });

  it("is for its Managers, not its Editors", async () => {
    const refused = { error: "Unauthorised." };
    expect(await cancelSeries("s1", "x", role("SERIES_EDITOR"))).toEqual(
      refused
    );
    // With no session at all, too.
    expect(await cancelSeries("s1", "x", role("SERIES_MANAGER"))).toEqual({});
    expect(await uncancelSeries("s1", role("SERIES_EDITOR"))).toEqual(refused);
    expect(await uncancelSeries("s1", role("SERIES_MANAGER"))).toEqual({});
  });

  it("refuses a removed Series, and bringing back one not cancelled", async () => {
    expect(await uncancelSeries("s1", admin())).toEqual({
      error: "This series isn't cancelled.",
    });
    await prisma.series.update({
      where: { id: "s1" },
      data: { removedAt: new Date() },
    });
    expect(await cancelSeries("s1", "x", admin())).toEqual({
      error: "This has been removed by 1Another.",
    });
  });
});

describe("deleting", () => {
  it.each([
    ["ended", from(-72)],
    ["cancelled", { ...from(48), cancelledAt: EARLIER }],
    ["removed", { ...from(48), removedAt: EARLIER }],
  ])(
    "is refused with a session that was published, now %s",
    async (_, data) => {
      await makeSession("e1", data);

      expect(await deleteSeries("s1", admin())).toEqual(HAS_SESSIONS);
      expect(await event("e1")).toMatchObject({ seriesId: "s1" });
    }
  );

  it("takes its drafts with it", async () => {
    const draft = await createEvent(input({ isDraft: true }), admin());
    if (!("id" in draft)) throw new Error(JSON.stringify(draft));

    expect(await deleteSeries("s1", admin())).toEqual({});

    expect(await prisma.series.count()).toBe(0);
    expect(await prisma.event.count()).toBe(0);
    expect(
      await triggerOf("NUDGE_DRAFT_UNPUBLISHED", `draft-nudge:${draft.id}`)
    ).toMatchObject({ withdrawnAt: expect.any(Date) });
  });
});

it("a session published as its Series is cancelled is never left running", async () => {
  for (let i = 0; i < 20; i++) {
    await makeSeries(`r${i}`, "c1");
    await makeEvent({
      id: `d${i}`,
      churchId: "c1",
      seriesId: `r${i}`,
      isDraft: true,
    });

    await Promise.all([
      cancelSeries(`r${i}`, "No leader", admin()),
      saveEvent(`d${i}`, input({ seriesId: `r${i}`, isDraft: false }), admin()),
    ]);

    const { isDraft, cancelledAt } = await event(`d${i}`);
    expect(isDraft || cancelledAt !== null).toBe(true);
  }
});
