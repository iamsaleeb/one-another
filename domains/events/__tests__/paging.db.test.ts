jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  updateTag: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({ getAbility: jest.fn() }));

import { cacheTag } from "next/cache";
import { prisma } from "@/lib/db";
import {
  as,
  attend,
  follow,
  makeChurch,
  makeEvent,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { cancelSeries } from "@/domains/series/lifecycle";
import { getManageableEventsPaged } from "../dal/manageable";
import {
  getFollowedChurchEventsPaged,
  getMyEventsPaged,
  getMyRegistrationsPaged,
  getOtherChurchEventsPaged,
} from "../actions/data";

// Weekly Series sessions and bulk saves share a timestamp, so paging must
// order ties by id or a page can skip or repeat rows.
const START = new Date("2030-06-01T10:00:00.000Z");
const END = new Date("2030-06-01T12:00:00.000Z");
const SAVED_AT = new Date("2030-01-01T00:00:00.000Z");
const COUNT = 25; // three pages of 10

const ids = Array.from(
  { length: COUNT },
  (_, i) => `e${String(i).padStart(2, "0")}`
);

async function collect(
  load: (
    cursor: string | null
  ) => Promise<{ items: Array<{ id: string }>; nextCursor: string | null }>
) {
  const seen: string[] = [];
  let cursor: string | null = null;
  do {
    const page = await load(cursor);
    seen.push(...page.items.map((e) => e.id));
    cursor = page.nextCursor;
  } while (cursor);
  return seen;
}

beforeEach(async () => {
  await makeUser("u1");
  await makeChurch("c1");
  // Insert in reverse so insertion order differs from id order.
  for (const id of [...ids].reverse()) {
    await makeEvent({
      id,
      churchId: "c1",
      datetime: START,
      endDatetime: END,
      isDraft: false,
    });
  }
});

it("pages through Events that start at the same time without gaps or repeats", async () => {
  const seen = await collect((cursor) =>
    getOtherChurchEventsPaged(null, cursor)
  );

  expect(seen).toEqual(ids);
});

it("pages through the Events of other Churches, and of followed ones", async () => {
  expect(
    await collect((cursor) => getOtherChurchEventsPaged("u1", cursor))
  ).toEqual(ids);

  await prisma.churchFollower.create({
    data: { churchId: "c1", userId: "u1" },
  });
  expect(
    await collect((cursor) => getFollowedChurchEventsPaged("u1", cursor))
  ).toEqual(ids);
});

it("pages through registrations", async () => {
  await prisma.eventAttendee.createMany({
    data: ids.map((eventId) => ({ eventId, userId: "u1" })),
  });

  expect(
    await collect((cursor) => getMyRegistrationsPaged("u1", cursor))
  ).toEqual(ids);
});

it("pages through the Events someone runs, undated drafts last", async () => {
  // First by id, so only its missing date puts it last.
  await makeEvent({ id: "a", churchId: "c1", isDraft: true });
  const { ability } = as("u1", {
    church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
  });

  expect(
    await collect((cursor) => getManageableEventsPaged(cursor, ability))
  ).toEqual([...ids, "a"]);
});

it("pages through Events saved at the same time without gaps or repeats", async () => {
  await prisma.savedEvent.createMany({
    data: ids.map((eventId) => ({
      id: `s-${eventId}`,
      userId: "u1",
      eventId,
      createdAt: SAVED_AT,
    })),
  });

  const seen = await collect((cursor) => getMyEventsPaged("u1", cursor));

  expect(seen).toEqual(ids);
});

it("lists registrations apart, and marks only the user's own", async () => {
  await makeUser("u2");
  await prisma.savedEvent.create({ data: { userId: "u1", eventId: "e00" } });
  await attend("e01", "u1");
  // Someone else's registration marks nothing for u1.
  await attend("e00", "u2");

  const mine = await getMyEventsPaged("u1", null);
  expect(
    mine.items.map(({ id, isRegistered }) => ({ id, isRegistered }))
  ).toEqual([
    { id: "e00", isRegistered: false },
    { id: "e01", isRegistered: true },
  ]);

  const registered = await getMyRegistrationsPaged("u1", null);
  expect(registered.items.map((e) => e.id)).toEqual(["e01"]);
});

describe("following a Series", () => {
  const WEEK = 7 * 24 * 3_600_000;
  const session = (n: number) => `w${n}`;
  const save = (eventId: string) =>
    prisma.savedEvent.create({ data: { userId: "u1", eventId } });
  const mine = async () =>
    (await getMyEventsPaged("u1", null)).items.map(({ id, series }) => ({
      id,
      series,
    }));

  // Nine weekly sessions, w1 the earliest.
  beforeEach(async () => {
    await makeSeries("s1", "c1");
    await follow("s1", "u1");
    for (let n = 1; n <= 9; n++)
      await makeEvent({
        id: session(n),
        churchId: "c1",
        seriesId: "s1",
        datetime: new Date(START.getTime() + n * WEEK),
        endDatetime: new Date(END.getTime() + n * WEEK),
      });
  });

  it("shows its next session, and how many more there are", async () => {
    expect(await mine()).toEqual([
      { id: "w1", series: { cadence: "WEEKLY", more: 8 } },
    ]);
  });

  it("passes over a cancelled session", async () => {
    await prisma.event.update({
      where: { id: "w1" },
      data: { cancelledAt: new Date() },
    });

    expect(await mine()).toEqual([
      { id: "w2", series: { cadence: "WEEKLY", more: 7 } },
    ]);
  });

  it("shows the sessions saved or registered for as Events of their own", async () => {
    await save("w1");
    await attend("w3", "u1");

    expect(await mine()).toEqual([
      { id: "w1", series: undefined },
      { id: "w2", series: { cadence: "WEEKLY", more: 6 } },
      { id: "w3", series: undefined },
    ]);
  });

  it("says so when there are no more", async () => {
    await prisma.event.deleteMany({
      where: { seriesId: "s1", id: { not: "w9" } },
    });

    expect(await mine()).toEqual([
      { id: "w9", series: { cadence: "WEEKLY", more: 0 } },
    ]);
  });

  it("shows only the Live session of a cancelled Series", async () => {
    const live = {
      datetime: new Date(Date.now() - 3_600_000),
      endDatetime: new Date(Date.now() + 3_600_000),
    };
    await prisma.event.update({ where: { id: "w1" }, data: live });
    const { ability } = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
    });
    expect(
      await cancelSeries("s1", "No leader", { ability, userId: "u1" })
    ).toEqual({});

    expect(await mine()).toEqual([
      { id: "w1", series: { cadence: "WEEKLY", more: 0 } },
    ]);
  });

  it("shows nothing of a removed Series", async () => {
    await prisma.series.update({
      where: { id: "s1" },
      data: { removedAt: new Date() },
    });
    expect(await mine()).toEqual([]);
  });

  it("goes stale with the Series, whose cadence it shows", async () => {
    await mine();
    expect((cacheTag as jest.Mock).mock.calls.flat()).toContain("series-s1");
  });

  it("pages 25 Series and saved Events without gaps or repeats", async () => {
    const expected: string[] = [];
    for (let i = 0; i < COUNT; i++) {
      const n = String(i).padStart(2, "0");
      await makeSeries(`p${n}`, "c1");
      await follow(`p${n}`, "u1");
      for (const [k, week] of [
        ["a", 0],
        ["b", 1],
      ] as const)
        await makeEvent({
          id: `p${n}${k}`,
          churchId: "c1",
          seriesId: `p${n}`,
          datetime: new Date(START.getTime() + week * WEEK),
          endDatetime: new Date(END.getTime() + week * WEEK),
        });
      expected.push(`p${n}a`);
      await save(ids[i]!);
    }
    // All start together but s1's first session, a week later.
    expect(await collect((cursor) => getMyEventsPaged("u1", cursor))).toEqual([
      ...ids,
      ...expected,
      "w1",
    ]);
  });
});
