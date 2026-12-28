jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { attend, makeChurch, makeEvent, makeUser } from "@/test/db/factories";
import { getCachedUnreadCount } from "../actions/data";
import { fanOut } from "../fan-out";
import {
  getInboxNotifications,
  type InboxCursor,
  markNotificationsRead,
} from "../inbox";
import { withdraw } from "../triggers";

const list = async () =>
  (await getInboxNotifications({ userId: "u1", limit: 20 })).items;

// u1's Event is cancelled and fanned out; no push is ever sent.
beforeEach(async () => {
  await makeChurch("c1");
  await makeEvent({ id: "e1", churchId: "c1", title: "Sunday Worship" });
  await makeUser("u1");
  await attend("e1", "u1");
  const t = await prisma.notificationTrigger.create({
    data: {
      type: "EVENT_CANCELLED",
      key: "e1",
      data: { eventId: "e1" },
      fireAt: new Date(),
    },
  });
  await fanOut(
    {
      triggerId: t.id,
      generation: t.generation,
      fireAt: t.fireAt.toISOString(),
    },
    { sendTrigger: async () => {}, sendPush: async () => {} }
  );
});

describe("Inbox", () => {
  it("lists a notification as soon as it is fanned out, before any push", async () => {
    expect(await list()).toEqual([
      expect.objectContaining({
        title: "Sunday Worship",
        body: "Cancelled",
        data: { url: "/events/e1" },
        readAt: null,
      }),
    ]);
    expect(
      await prisma.delivery.findMany({ select: { status: true } })
    ).toEqual([{ status: "PENDING" }]);
  });

  it("counts it unread until marked read", async () => {
    expect(await getCachedUnreadCount("u1")).toBe(1);

    await markNotificationsRead("u1");

    expect(await getCachedUnreadCount("u1")).toBe(0);
    expect((await list())[0]!.readAt).not.toBeNull();
  });

  it("keeps listing one withdrawn after fan-out", async () => {
    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });

    expect(await list()).toHaveLength(1);
  });
});

describe("Inbox pages", () => {
  const T0 = new Date("2030-01-01T00:00:00.000Z");
  let generation = 0;

  // u2's notifications, in this order newest first. Three at a time share a
  // createdAt, so the id has to settle ties.
  async function received(count: number, data: object = SNAPSHOT) {
    const t = await prisma.notificationTrigger.findFirstOrThrow();
    const ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const n = await prisma.notification.create({
        data: {
          userId: "u2",
          triggerId: t.id,
          generation: ++generation,
          type: "EVENT_CANCELLED",
          data,
          createdAt: new Date(T0.getTime() + Math.floor(generation / 3) * 1000),
        },
      });
      ids.push(n.id);
    }
    return ids;
  }
  const SNAPSHOT = {
    eventId: "e1",
    eventTitle: "Sunday Worship",
    reason: null,
  };

  const newestFirst = () =>
    prisma.notification
      .findMany({
        where: { userId: "u2" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true },
      })
      .then((rows) => rows.map((r) => r.id));

  const load = (cursor?: InboxCursor | null) =>
    getInboxNotifications({
      userId: "u2",
      cursor: cursor ?? undefined,
      limit: 20,
    });

  beforeEach(async () => {
    generation = 0;
    await makeUser("u2");
  });

  it("shows every notification exactly once, in order, across loads", async () => {
    await received(45);

    const first = await load();
    const second = await load(first.nextCursor);
    const third = await load(second.nextCursor);

    expect([first, second, third].map((p) => p.items.length)).toEqual([
      20, 20, 5,
    ]);
    expect([first, second, third].map((p) => p.hasMore)).toEqual([
      true,
      true,
      false,
    ]);
    expect(third.nextCursor).toBeNull();
    expect(
      [first, second, third].flatMap((p) => p.items.map((n) => n.id))
    ).toEqual(await newestFirst());
  });

  it("is not shifted by a notification that arrives between loads", async () => {
    await received(45);
    const before = await newestFirst();

    const first = await load();
    await prisma.notification.create({
      data: {
        userId: "u2",
        triggerId: (await prisma.notificationTrigger.findFirstOrThrow()).id,
        generation: 1000,
        type: "EVENT_CANCELLED",
        data: SNAPSHOT,
        createdAt: new Date(T0.getTime() + 3_600_000),
      },
    });
    const second = await load(first.nextCursor);
    const third = await load(second.nextCursor);

    expect(
      [first, second, third].flatMap((p) => p.items.map((n) => n.id))
    ).toEqual(before);
  });

  it("keeps going past a page whose rows do not all parse", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    await received(5);
    await received(20, { eventId: "e1" });

    const first = await load();
    const second = await load(first.nextCursor);

    expect(first.items).toHaveLength(0);
    expect(first.hasMore).toBe(true);
    expect(second.items).toHaveLength(5);
    expect(second.hasMore).toBe(false);
    error.mockRestore();
  });
});
