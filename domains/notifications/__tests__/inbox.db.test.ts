jest.mock("next/cache", () => ({
  revalidateTag: jest.fn(),
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { attend, makeChurch, makeEvent, makeUser } from "@/test/db/factories";
import { getCachedUnreadCount } from "../actions/data";
import { fanOut } from "../fan-out";
import { getInboxNotifications, markNotificationsRead } from "../inbox";
import { withdraw } from "../triggers";

const list = () =>
  getInboxNotifications({ userId: "u1", page: 1, pageSize: 20 });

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
        title: "Event Cancelled",
        body: "Sunday Worship has been cancelled",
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
    expect((await list())[0].readAt).not.toBeNull();
  });

  it("keeps listing one withdrawn after fan-out", async () => {
    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });

    expect(await list()).toHaveLength(1);
  });
});
