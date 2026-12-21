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
import { alterCategory, restoreCategories } from "@/test/categories";
import {
  as,
  follow,
  makeAddress,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
  pending,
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
  await prisma.notification.create({
    data: {
      userId: "u1",
      type: "NEW_SERIES_SESSION",
      title: "New Session Added",
      body: "",
      scheduledFor: new Date(),
      dedupeKey: "s1:e1",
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

  it("is refused in a Church the user may not create Series in", async () => {
    const creator = as("u1", {
      church: [{ churchId: "c1", role: "EVENT_CREATOR" }],
    });
    expect(await createSeries(seriesInput("c1"), creator)).toEqual({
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
    // Open only on the day it already is in Kiritimati (UTC+14), always a
    // different day from Honolulu (UTC-10).
    const md = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Pacific/Kiritimati",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()) as "01-01";
    alterCategory("CAMP", { season: { from: md, to: md } });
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

    expect(await pending("NEW_SERIES_SESSION")).toEqual([]);
  });

  it("makes the lists and its Events' pages stale", async () => {
    await deleteSeries("s1", admin());

    expect(staleTags()).toEqual(
      expect.arrayContaining(["event-e1", "event-e2", "churches", "church-c1"])
    );
  });

  it("is refused to a Series manager", async () => {
    const manager = as("u1", {
      series: [{ seriesId: "s1", role: "SERIES_MANAGER" }],
    });
    expect(await deleteSeries("s1", manager)).toEqual({
      error: "Unauthorised.",
    });
  });

  it("changes nothing when refused", async () => {
    expect(await deleteSeries("s1", as("u1"))).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.series.count()).toBe(1);
    expect(await pending("NEW_SERIES_SESSION")).toHaveLength(1);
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
      organiser: [{ organiserId: "o1", role: "ORGANISER_MANAGER" }],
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
      organiser: [{ organiserId: "o1", role: "ORGANISER_MANAGER" }],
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

describe("where a Series is held", () => {
  const place = (id: string) =>
    prisma.series.findUniqueOrThrow({
      where: { id },
      select: { atChurch: true, addressId: true, location: true },
    });

  it("is at its Church, or at an address of its own", async () => {
    await makeAddress("park");
    const result = await createSeries(
      {
        ...seriesInput("c1"),
        location: "",
        atChurch: false,
        address: { id: "park", label: "x" },
      },
      admin()
    );
    if (!("id" in result)) throw new Error(JSON.stringify(result));
    const atPark = { atChurch: false, addressId: "park", location: null };
    expect(await place(result.id)).toEqual(atPark);

    // A save that doesn't mention the place leaves it there.
    await saveSeries(
      result.id,
      { ...seriesInput("c1"), location: "" },
      admin()
    );
    expect(await place(result.id)).toEqual(atPark);

    await saveSeries(
      result.id,
      { ...seriesInput("c1"), atChurch: true },
      admin()
    );
    expect(await place(result.id)).toEqual({
      atChurch: true,
      addressId: null,
      location: "Hall",
    });
  });

  it("needs an address", async () => {
    await prisma.church.update({
      where: { id: "c1" },
      data: { addressId: null },
    });
    const refused = { fieldErrors: { address: [expect.any(String)] } };
    expect(await createSeries(seriesInput("c1"), admin())).toEqual(refused);
    expect(
      await createSeries(
        { ...seriesInput("c1"), atChurch: false, address: null },
        admin()
      )
    ).toEqual(refused);
  });
});
