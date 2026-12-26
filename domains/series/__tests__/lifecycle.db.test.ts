// The Series lifecycle against a real database: each change, what it does to
// the Series' Events, and which pages it makes stale.
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import {
  createSeries,
  deleteSeries,
  followSeries,
  saveSeries,
  unfollowSeries,
} from "../lifecycle";
import { addDays } from "@/lib/coptic-calendar";
import { dayInTimeZone } from "@/lib/datetime";
import { alterCategory, restoreCategories } from "@/test/categories";
import {
  as,
  follow,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
  triggerOf,
} from "@/test/db/factories";

const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

const seriesInput = (churchId: string) => ({
  name: "Youth Night",
  description: "Weekly",
  cadence: "WEEKLY" as const,
  location: "Hall",
  category: "YOUTH_MEETING" as const,
  churchId,
});

// Admin of both Churches, so a Series staying put is never down to permission.
const admin = () =>
  as("admin", {
    church: [
      { churchId: "c1", role: "CHURCH_ADMIN" },
      { churchId: "c2", role: "CHURCH_ADMIN" },
    ],
  });

beforeEach(async () => {
  jest.clearAllMocks();
  await Promise.all(["admin", "u1"].map((id) => makeUser(id)));
  await makeChurch("c1");
  await makeChurch("c2");
  await makeSeries("s1", "c1");
  await makeEvent({ id: "e1", churchId: "c1", seriesId: "s1" });
  await makeEvent({ id: "e2", churchId: "c1", seriesId: "s1" });
  await follow("s1", "u1");
  await prisma.notificationTrigger.create({
    data: {
      type: "NEW_SERIES_SESSION",
      key: "s1:e1",
      data: { seriesId: "s1", eventId: "e1" },
      fireAt: new Date(),
    },
  });
});

describe("creating a Series", () => {
  it("records who created it and refreshes the lists", async () => {
    const result = await createSeries(
      { ...seriesInput("c1"), photoUrl: "https://x/p.jpg" },
      admin()
    );
    if (!("id" in result)) throw new Error("expected a Series");

    expect(
      await prisma.series.findUnique({ where: { id: result.id } })
    ).toEqual(
      expect.objectContaining({
        churchId: "c1",
        createdById: "admin",
        photoUrl: "https://x/p.jpg",
      })
    );
    expect(staleTags()).toEqual(
      expect.arrayContaining(["series", "churches", "church-c1", "events-list"])
    );
  });

  it("makes someone on the Team the Manager of the Series they created", async () => {
    const team = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    const result = await createSeries(seriesInput("c1"), team);
    if (!("id" in result)) throw new Error("expected a Series");
    expect(
      await prisma.grant.findMany({ where: { seriesId: result.id } })
    ).toEqual([
      expect.objectContaining({ userId: "u1", role: "SERIES_MANAGER" }),
    ]);
  });

  it("is refused in a Church the user may not create Series in", async () => {
    const team = as("u1", {
      church: [{ churchId: "c2", role: "CHURCH_TEAM" }],
    });
    expect(await createSeries(seriesInput("c1"), team)).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.series.count()).toBe(1);
  });
});

describe("saving a Series", () => {
  it("updates its fields and its own pages", async () => {
    expect(
      await saveSeries("s1", { ...seriesInput("c1"), name: "Renamed" }, admin())
    ).toEqual({});

    expect(await prisma.series.findUnique({ where: { id: "s1" } })).toEqual(
      expect.objectContaining({ name: "Renamed", photoUrl: null })
    );
    expect(staleTags()).toEqual(
      expect.arrayContaining(["series", "series-s1", "church-c1"])
    );
  });

  it("lets a Series manager edit their own Series", async () => {
    const manager = as("u1", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    expect(
      await saveSeries("s1", { ...seriesInput("c1"), name: "Mine" }, manager)
    ).toEqual({});
  });

  it("tells a missing Series apart from a forbidden one", async () => {
    expect(await saveSeries("nope", seriesInput("c1"), admin())).toEqual({
      error: "Series not found.",
    });
    expect(await saveSeries("s1", seriesInput("c1"), as("u1"))).toEqual({
      error: "Unauthorised.",
    });
  });
});

describe("a closed Category (out of Season or retired)", () => {
  afterEach(restoreCategories);
  const refused = {
    fieldErrors: { category: ["Camp is no longer offered"] },
  };

  it("can't be given to a new Series", async () => {
    alterCategory("CAMP", { retired: true });
    expect(
      await createSeries({ ...seriesInput("c1"), category: "CAMP" }, admin())
    ).toEqual(refused);
    expect(await prisma.series.count()).toBe(1);
  });

  it("can't be changed to, but a Series may keep its own", async () => {
    alterCategory("CAMP", { retired: true });
    expect(
      await saveSeries(
        "s1",
        { ...seriesInput("c1"), category: "CAMP" },
        admin()
      )
    ).toEqual(refused);
    await prisma.series.update({
      where: { id: "s1" },
      data: { category: "CAMP" },
    });
    expect(
      await saveSeries(
        "s1",
        { ...seriesInput("c1"), category: "CAMP", name: "Kept" },
        admin()
      )
    ).toEqual({});
  });

  it("is judged on the calendar of the zone the form was filled in", async () => {
    // Opens on the day it already is in Kiritimati (UTC+14), always a later
    // day than in Honolulu (UTC-10).
    const opens = dayInTimeZone(new Date(), "Pacific/Kiritimati");
    const starts = addDays(opens, 28);
    alterCategory("CAMP", { season: () => ({ from: starts, to: starts }) });
    const camp = { ...seriesInput("c1"), category: "CAMP" as const };
    expect(
      await createSeries({ ...camp, timezone: "Pacific/Kiritimati" }, admin())
    ).toHaveProperty("id");
    expect(
      await createSeries({ ...camp, timezone: "Pacific/Honolulu" }, admin())
    ).toHaveProperty("fieldErrors");
  });
});

describe("a Series' Church", () => {
  it("stays the same, whatever Church was sent, and its Events stay too", async () => {
    // The form sends no Church; a stray one from any other caller is ignored.
    expect(await saveSeries("s1", seriesInput("c2"), admin())).toEqual({});

    expect(await prisma.series.findUnique({ where: { id: "s1" } })).toEqual(
      expect.objectContaining({ churchId: "c1", name: "Youth Night" })
    );
    expect((await prisma.event.findMany()).map((e) => e.churchId)).toEqual([
      "c1",
      "c1",
    ]);
    expect(staleTags()).not.toContain("church-c2");
  });
});

describe("deleting a Series", () => {
  it("keeps its Events as standalone Events in the Church", async () => {
    expect(await deleteSeries("s1", admin())).toEqual({});

    expect(await prisma.event.findMany({ orderBy: { id: "asc" } })).toEqual([
      expect.objectContaining({ id: "e1", churchId: "c1", seriesId: null }),
      expect.objectContaining({ id: "e2", churchId: "c1", seriesId: null }),
    ]);
  });

  it("withdraws its sessions' pending new-session notices", async () => {
    await deleteSeries("s1", admin());

    expect(await triggerOf("NEW_SERIES_SESSION", "s1:e1")).toMatchObject({
      withdrawnAt: expect.any(Date),
    });
  });

  it("makes the lists and its Events' pages stale", async () => {
    await deleteSeries("s1", admin());

    expect(staleTags()).toEqual(
      expect.arrayContaining(["event-e1", "event-e2", "churches", "church-c1"])
    );
  });

  it("is open to its Manager, but not its Editor", async () => {
    const editor = as("u1", {
      series: [{ seriesId: "s1", role: "SERIES_EDITOR" }],
    });
    expect(await deleteSeries("s1", editor)).toEqual({
      error: "Unauthorised.",
    });
    const manager = as("u1", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    expect(await deleteSeries("s1", manager)).toEqual({});
  });

  it("changes nothing when refused", async () => {
    expect(await deleteSeries("s1", as("u1"))).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.series.count()).toBe(1);
    expect(await triggerOf("NEW_SERIES_SESSION", "s1:e1")).toMatchObject({
      withdrawnAt: null,
    });
  });
});

describe("following a Series", () => {
  const followers = () =>
    prisma.seriesFollower.findMany({ where: { seriesId: "s1" } });

  it("adds the follower once, however often they follow", async () => {
    expect(await followSeries("s1", as("admin"))).toEqual({});
    expect(await followSeries("s1", as("admin"))).toEqual({});

    expect((await followers()).map((f) => f.userId).sort()).toEqual([
      "admin",
      "u1",
    ]);
    expect(staleTags()).toEqual(
      expect.arrayContaining(["series-s1", "user-events-admin"])
    );
  });

  it("removes the follower, and unfollowing again changes nothing", async () => {
    expect(await unfollowSeries("s1", as("u1"))).toEqual({});
    expect(await unfollowSeries("s1", as("u1"))).toEqual({});

    expect(await followers()).toEqual([]);
  });

  it("needs a signed-in user", async () => {
    expect(await followSeries("s1", as(null))).toEqual({
      error: "You must be signed in.",
    });
    expect(await unfollowSeries("s1", as(null))).toEqual({
      error: "You must be signed in.",
    });
  });

  it("reports a Series that does not exist", async () => {
    expect(await followSeries("nope", as("u1"))).toEqual({
      error: "Series not found.",
    });
  });
});

describe("a Series' Organiser", () => {
  beforeEach(async () => {
    await makeOrganiser("o1", "c1");
    await makeOrganiser("o3", "c2");
  });

  it("is set when the Series is created", async () => {
    const manager = as("u1", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
    });
    const result = await createSeries(
      { ...seriesInput("c1"), organiserId: "o1" },
      manager
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    expect(
      await prisma.series.findUniqueOrThrow({ where: { id: result.id } })
    ).toEqual(expect.objectContaining({ churchId: "c1", organiserId: "o1" }));
  });

  it("can't be the Church itself for an Organiser's manager", async () => {
    const manager = as("u1", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
    });
    expect(await createSeries(seriesInput("c1"), manager)).toEqual({
      error: "Unauthorised.",
    });
  });

  it("must belong to the Series' Church", async () => {
    expect(
      await createSeries({ ...seriesInput("c1"), organiserId: "o3" }, admin())
    ).toEqual({ fieldErrors: { organiserId: [expect.any(String)] } });
  });
});
