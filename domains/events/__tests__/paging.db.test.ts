jest.mock("next/cache", () => ({ cacheTag: jest.fn(), cacheLife: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({ getAbility: jest.fn() }));

import { prisma } from "@/lib/db";
import {
  as,
  attend,
  makeChurch,
  makeEvent,
  makeUser,
} from "@/test/db/factories";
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
