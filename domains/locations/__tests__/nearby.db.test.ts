// "Near me" against a real database, distance index included.
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { signInAs } from "@/domains/roles/testing";
import {
  attend,
  makeAddress,
  makeChurch,
  makeEvent,
  makeUser,
} from "@/test/db/factories";
import {
  nearbyAddressesAction,
  nearbyChurchesAction,
  nearbyEventsAction,
} from "../actions/nearby";
import { addressesInRange } from "../dal/nearby";

const SYDNEY = { latitude: -33.8732, longitude: 151.2061 };
const PARRAMATTA = { latitude: -33.8163, longitude: 151.0034 }; // 20 km
const WOLLONGONG = { latitude: -34.4264, longitude: 150.8986 }; // 68 km
const NEWCASTLE = { latitude: -32.9272, longitude: 151.7708 }; // 118 km

const inDays = (n: number) => {
  const datetime = new Date(Date.now() + n * 86_400_000);
  return { datetime, endDatetime: new Date(datetime.getTime() + 3_600_000) };
};
const ids = async (
  query: Parameters<typeof nearbyEventsAction>[0],
  cursor: string | null = null
) => (await nearbyEventsAction(query, cursor))?.items.map((e) => e.id);

beforeEach(async () => {
  jest.clearAllMocks();
  signInAs(null);
  await makeChurch("syd", SYDNEY);
  await makeChurch("par", PARRAMATTA);
  await makeChurch("wol", WOLLONGONG);
  await makeChurch("new", NEWCASTLE);
  await makeChurch("nowhere");
});

describe("nearbyEventsAction", () => {
  it("lists what is in range, soonest first, with its distance", async () => {
    await makeEvent({ id: "far", churchId: "new", ...inDays(1) });
    await makeEvent({ id: "later", churchId: "syd", ...inDays(3) });
    await makeEvent({ id: "sooner", churchId: "wol", ...inDays(2) });
    await makeEvent({ id: "unknown", churchId: "nowhere", ...inDays(1) });

    const result = await nearbyEventsAction(
      { origin: SYDNEY, radius: 100 },
      null
    );
    expect(result?.church).toBeNull();
    expect(result?.items.map((e) => e.id)).toEqual(["sooner", "later"]);
    expect(Math.round((result?.items[0].distance ?? 0) / 1000)).toBe(68);
    expect(await ids({ origin: SYDNEY, radius: 50 })).toEqual(["later"]);
  });

  it("measures to where the Event is, not to its Church", async () => {
    await makeAddress("camp", NEWCASTLE);
    await makeEvent({
      id: "camp",
      churchId: "syd",
      atChurch: false,
      addressId: "camp",
      ...inDays(1),
    });
    // Held elsewhere, but nobody has said where.
    await makeEvent({
      id: "vague",
      churchId: "syd",
      atChurch: false,
      ...inDays(1),
    });
    expect(await ids({ origin: SYDNEY, radius: 100 })).toEqual([]);
    expect(await ids({ origin: NEWCASTLE, radius: 10 })).toEqual(["camp"]);
  });

  it("leaves out drafts and Events that are over, but not Live ones", async () => {
    const hour = 3_600_000;
    await makeEvent({
      id: "draft",
      churchId: "syd",
      isDraft: true,
      ...inDays(1),
    });
    await makeEvent({ id: "over", churchId: "syd", ...inDays(-2) });
    await makeEvent({
      id: "live",
      churchId: "syd",
      datetime: new Date(Date.now() - hour),
      endDatetime: new Date(Date.now() + hour),
    });
    expect(await ids({ origin: SYDNEY, radius: 10 })).toEqual(["live"]);
  });

  it("pages through Events that start at the same time", async () => {
    const same = inDays(1);
    const all = Array.from({ length: 13 }, (_, i) => `e${10 + i}`);
    for (const id of all) await makeEvent({ id, churchId: "syd", ...same });

    const query = { origin: SYDNEY, radius: 10 as const };
    const first = await nearbyEventsAction(query, null);
    expect(first?.nextCursor).toBe("e19");
    const second = await nearbyEventsAction(query, "e19");
    expect(second?.nextCursor).toBeNull();
    expect([...(first?.items ?? []), ...(second?.items ?? [])]).toHaveLength(
      13
    );
    expect(second?.items.map((e) => e.id)).toEqual(all.slice(10));
  });

  it("refuses a distance that isn't on offer", async () => {
    await expect(
      nearbyEventsAction({ origin: SYDNEY, radius: 5000 }, null)
    ).rejects.toThrow();
  });
});

describe("Following", () => {
  beforeEach(async () => {
    await makeEvent({ id: "ours", churchId: "par", ...inDays(1) });
    await makeEvent({ id: "theirs", churchId: "syd", ...inDays(2) });
  });

  it("keeps to the Churches the user follows", async () => {
    await makeUser("u1");
    await prisma.churchFollower.create({
      data: { churchId: "par", userId: "u1" },
    });
    signInAs("u1");
    const near = (following: boolean) =>
      nearbyEventsAction({ origin: SYDNEY, radius: 50 }, null, following);
    expect((await near(true))?.items.map((e) => e.id)).toEqual(["ours"]);
    expect((await near(false))?.items.map((e) => e.id)).toEqual([
      "ours",
      "theirs",
    ]);
  });

  it("finds nothing for a guest", async () => {
    const result = await nearbyEventsAction(
      { origin: SYDNEY, radius: 50 },
      null,
      true
    );
    expect(result?.items).toEqual([]);
  });
});

describe("nearbyAddressesAction", () => {
  it("refuses too many addresses at once", async () => {
    await expect(
      nearbyAddressesAction(
        { origin: SYDNEY, radius: 25 },
        Array.from({ length: 201 }, (_, i) => `a${i}`)
      )
    ).rejects.toThrow();
  });

  it("gives how far each address asked about is, if in range", async () => {
    const churches = await prisma.church.findMany({
      where: { id: { in: ["syd", "par", "wol"] } },
      select: { id: true, addressId: true },
    });
    const at = Object.fromEntries(churches.map((c) => [c.id, c.addressId]));
    const result = await nearbyAddressesAction(
      { origin: SYDNEY, radius: 25 },
      [at.par, at.wol].filter((id): id is string => !!id)
    );
    expect(result?.church).toBeNull();
    // Sydney's is in range too, but wasn't asked about.
    expect(Object.keys(result?.metres ?? {})).toEqual([at.par]);
    expect(Math.round((result?.metres[at.par ?? ""] ?? 0) / 1000)).toBe(20);
  });
});

describe("where it measures from when the position isn't known", () => {
  const unknown = { origin: null, radius: 10 as const };
  const from = async () =>
    (await nearbyEventsAction(unknown, null))?.church?.id;

  beforeEach(async () => {
    await makeUser("u1");
    signInAs("u1");
  });
  const followChurch = (churchId: string, day: number) =>
    prisma.churchFollower.create({
      data: { churchId, userId: "u1", createdAt: new Date(2030, 0, day) },
    });

  it("is the Church of the user's next Event", async () => {
    await followChurch("new", 1);
    await makeEvent({ id: "over", churchId: "wol", ...inDays(-2) });
    await makeEvent({ id: "next", churchId: "par", ...inDays(1) });
    await makeEvent({ id: "after", churchId: "syd", ...inDays(2) });
    for (const id of ["over", "next", "after"]) await attend(id, "u1");
    expect(await from()).toBe("par");
  });

  it("is otherwise the Church followed last that has an address", async () => {
    await followChurch("par", 1);
    await followChurch("wol", 2);
    await followChurch("nowhere", 3);
    expect(await from()).toBe("wol");
  });

  it("is nowhere for a guest, or a user with neither", async () => {
    expect(await nearbyEventsAction(unknown, null)).toBeNull();
    signInAs(null);
    expect(await nearbyEventsAction(unknown, null)).toBeNull();
  });

  it("is the Church chosen, unless it has no coordinates", async () => {
    const near = (churchId: string) =>
      nearbyChurchesAction({ origin: { churchId }, radius: 25 });
    expect(await near("syd")).toEqual({
      church: { id: "syd", name: "Church syd" },
      items: [
        { id: "syd", distance: 0 },
        { id: "par", distance: expect.any(Number) },
      ],
    });
    expect(await near("nowhere")).toBeNull();
    expect(await near("missing")).toBeNull();
  });
});

it("uses the distance index", async () => {
  await prisma.$executeRaw`INSERT INTO addresses (id, street, city, latitude, longitude)
    SELECT 'x' || n, 'x', 'x', -40 + random() * 20, 115 + random() * 35
    FROM generate_series(1, 5000) n`;
  await prisma.$executeRaw`ANALYZE addresses`;
  // The search itself, so it and the index can't drift apart unnoticed. With so
  // few rows reading them all is about as quick, so that is ruled out.
  const [, plan] = await prisma.$transaction([
    prisma.$executeRaw`SET LOCAL enable_seqscan = off`,
    prisma.$queryRaw<Array<{ "QUERY PLAN": string }>>`
      EXPLAIN ${addressesInRange(SYDNEY, 10)}`,
  ]);
  expect(plan.map((r) => r["QUERY PLAN"]).join("\n")).toContain(
    "addresses_globe_idx"
  );
});
