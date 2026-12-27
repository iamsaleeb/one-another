jest.mock("next/cache", () => ({ revalidateTag: jest.fn() }));
jest.mock("@vercel/functions", () => ({ metric: jest.fn() }));

import { metric } from "@vercel/functions";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { attend, makeChurch, makeEvent, makeUser } from "@/test/db/factories";
import { fanOut } from "../fan-out";
import { deliverPush } from "../push-delivery";
import type { PushSender } from "../push";
import { REGISTRY } from "../registry";
import type { PushMessageBatch, Transport, TriggerMessage } from "../transport";
import { withdraw } from "../triggers";

const NOW = new Date("2030-06-01T08:00:00.000Z");
const at = (ms: number) => new Date(NOW.getTime() + ms);

// Records each push batch.
function fakeTransport() {
  const pushed: PushMessageBatch[] = [];
  const transport: Transport = {
    async sendTrigger() {
      throw new Error("not used here");
    },
    async sendPush(m) {
      pushed.push(m);
    },
  };
  return { transport, pushed };
}

// An Event with these Attendees, and its cancellation trigger.
async function cancelled(
  attendees: string[],
  over: { fireAt?: Date; data?: object; withdrawnAt?: Date } = {}
) {
  await makeChurch("c1");
  await makeEvent({ id: "e1", churchId: "c1", title: "Sunday Worship" });
  for (const id of attendees) {
    await makeUser(id);
    await attend("e1", id);
  }
  return prisma.notificationTrigger.create({
    data: {
      type: "EVENT_CANCELLED",
      key: "e1",
      data: over.data ?? { eventId: "e1" },
      fireAt: over.fireAt ?? NOW,
      withdrawnAt: over.withdrawnAt,
      enqueuedAt: NOW,
    },
  });
}

// Many Audience members at once: each save makes them one.
async function savedBy(count: number) {
  const ids = Array.from({ length: count }, (_, i) => `s${i}`);
  await prisma.user.createMany({
    data: ids.map((id) => ({ id, email: `${id}@test.local` })),
  });
  await prisma.savedEvent.createMany({
    data: ids.map((userId) => ({ userId, eventId: "e1" })),
  });
  return ids;
}

const message = (t: {
  id: string;
  generation: number;
  fireAt: Date;
}): TriggerMessage => ({
  triggerId: t.id,
  generation: t.generation,
  fireAt: t.fireAt.toISOString(),
});

const triggerRow = (id: string) =>
  prisma.notificationTrigger.findUniqueOrThrow({ where: { id } });

async function expectNothingWritten(id: string) {
  expect(await prisma.notification.count()).toBe(0);
  expect(await prisma.delivery.count()).toBe(0);
  expect((await triggerRow(id)).firedAt).toBeNull();
}

afterEach(() => jest.restoreAllMocks());

beforeEach(() => {
  jest.mocked(revalidateTag).mockClear();
  jest.mocked(metric).mockClear();
});

describe("fanOut", () => {
  it("writes an inbox item and a pending push for each Audience member", async () => {
    const t = await cancelled(["u1", "u2", "u3"]);
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 3 });

    const notifications = await prisma.notification.findMany({
      include: { deliveries: true },
      orderBy: { userId: "asc" },
    });
    expect(notifications.map((n) => n.userId)).toEqual(["u1", "u2", "u3"]);
    for (const n of notifications) {
      expect(n).toMatchObject({
        triggerId: t.id,
        generation: 0,
        type: "EVENT_CANCELLED",
        data: { eventId: "e1", eventTitle: "Sunday Worship" },
      });
      expect(n.deliveries).toEqual([
        expect.objectContaining({ channel: "PUSH", status: "PENDING" }),
      ]);
    }
    const deliveryIds = notifications.map((n) => n.deliveries[0]!.id);
    expect(pushed).toHaveLength(1);
    expect([...pushed[0]!.deliveryIds].sort()).toEqual(deliveryIds.sort());
    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
    for (const id of ["u1", "u2", "u3"])
      expect(revalidateTag).toHaveBeenCalledWith(`user-notifications-${id}`, {
        expire: 0,
      });
  });

  it("the actor does not hear about their own action", async () => {
    const t = await cancelled(["u1", "u2", "u3"]);
    await prisma.notificationTrigger.update({
      where: { id: t.id },
      data: { actorId: "u2" },
    });
    const { transport } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 2 });

    const notifications = await prisma.notification.findMany({
      orderBy: { userId: "asc" },
    });
    expect(notifications.map((n) => n.userId)).toEqual(["u1", "u3"]);
    expect(await prisma.delivery.count()).toBe(2);
  });

  it("fires with nobody told when its only recipient is gone", async () => {
    // A role trigger names its person directly, so deleting them doesn't
    // take them out of its data.
    await makeUser("u1");
    await makeChurch("c1");
    const t = await prisma.notificationTrigger.create({
      data: {
        type: "ROLE_GRANTED",
        key: "grant:u1:CHURCH:c1",
        data: {
          userId: "u1",
          resource: { type: "CHURCH", id: "c1" },
          role: "CHURCH_TEAM",
        },
        fireAt: NOW,
      },
    });
    await prisma.user.delete({ where: { id: "u1" } });
    const { transport } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });
    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
    expect(await prisma.notification.count()).toBe(0);
  });

  it("tells the other recipients when one of them is gone", async () => {
    const t = await cancelled(["u1", "u2"]);
    const definition = REGISTRY.EVENT_CANCELLED;
    jest
      .spyOn(definition, "recipients")
      .mockResolvedValue(["u1", "deleted", "u2"]);
    const { transport } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 2 });
    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
  });

  it("reports how many it notified and how late it fired", async () => {
    const t = await cancelled(["u1", "u2", "u3"], { fireAt: at(-5000) });

    await fanOut(message(t), fakeTransport().transport, NOW);

    expect(jest.mocked(metric).mock.calls).toEqual([
      ["notifications.fanned_out", 3, { type: "EVENT_CANCELLED" }],
      ["notifications.fan_out_lag_ms", 5000, { type: "EVENT_CANCELLED" }],
    ]);
  });

  it("reports one with nobody to tell, and nothing for a stale message", async () => {
    const t = await cancelled([]);
    const { transport } = fakeTransport();

    await fanOut(message(t), transport, NOW);
    await fanOut(message(t), transport, NOW);

    expect(jest.mocked(metric).mock.calls).toEqual([
      ["notifications.fanned_out", 0, { type: "EVENT_CANCELLED" }],
      ["notifications.fan_out_lag_ms", 0, { type: "EVENT_CANCELLED" }],
    ]);
  });

  it("does nothing when the same message comes again", async () => {
    const t = await cancelled(["u1", "u2", "u3"]);
    const { transport, pushed } = fakeTransport();
    await fanOut(message(t), transport, NOW);
    jest.mocked(revalidateTag).mockClear();

    expect(await fanOut(message(t), transport, at(1000))).toEqual({
      notified: 0,
    });

    expect(await prisma.notification.count()).toBe(3);
    expect(await prisma.delivery.count()).toBe(3);
    expect(pushed).toHaveLength(1);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("drops a message for an old generation", async () => {
    const t = await cancelled(["u1"]);
    await prisma.notificationTrigger.update({
      where: { id: t.id },
      data: { generation: 1 },
    });
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });

    await expectNothingWritten(t.id);
    expect(pushed).toEqual([]);
  });

  it("drops a message for a withdrawn trigger", async () => {
    const t = await cancelled(["u1"], { withdrawnAt: NOW });
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });

    await expectNothingWritten(t.id);
    expect(pushed).toEqual([]);
  });

  it("drops a message for an old fireAt", async () => {
    const t = await cancelled(["u1"]);
    const { transport, pushed } = fakeTransport();

    expect(
      await fanOut(
        { ...message(t), fireAt: at(-60_000).toISOString() },
        transport,
        NOW
      )
    ).toEqual({ notified: 0 });

    await expectNothingWritten(t.id);
    expect(pushed).toEqual([]);
  });

  it("drops a message for a trigger that is gone", async () => {
    const { transport, pushed } = fakeTransport();

    expect(
      await fanOut(
        { triggerId: "gone", generation: 0, fireAt: NOW.toISOString() },
        transport,
        NOW
      )
    ).toEqual({ notified: 0 });
    expect(pushed).toEqual([]);
  });

  it("hands back a trigger that came early for dispatch to send again", async () => {
    const t = await cancelled(["u1"], { fireAt: at(10 * 60_000) });
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({
      notified: 0,
      requeued: true,
    });

    await expectNothingWritten(t.id);
    expect((await triggerRow(t.id)).enqueuedAt).toBeNull();
    expect(pushed).toEqual([]);
  });

  it("fans out one that came a little early", async () => {
    const t = await cancelled(["u1"], { fireAt: at(30_000) });
    const { transport } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 1 });
  });

  it("fires bad data without writing or retrying", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const t = await cancelled(["u1"], { data: { nope: true } });
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });

    expect(await prisma.notification.count()).toBe(0);
    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
    expect(pushed).toEqual([]);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`Invalid EVENT_CANCELLED trigger ${t.id} data`)
    );
  });

  it("fires one whose Event is gone without writing", async () => {
    const t = await cancelled(["u1"], { data: { eventId: "missing" } });
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });

    expect(await prisma.notification.count()).toBe(0);
    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
    expect(pushed).toEqual([]);
  });

  it("fires one with nobody to tell", async () => {
    const t = await cancelled([]);
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({ notified: 0 });

    expect((await triggerRow(t.id)).firedAt).toEqual(NOW);
    expect(pushed).toEqual([]);
  });

  it("sends pushes in batches of 100", async () => {
    const t = await cancelled([]);
    await savedBy(250);
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({
      notified: 250,
    });

    expect(
      pushed.map((b) => b.deliveryIds.length).sort((a, b) => a - b)
    ).toEqual([50, 100, 100]);
    expect(new Set(pushed.flatMap((b) => b.deliveryIds)).size).toBe(250);
  });

  it("logs a failed push batch and still sends the rest", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const t = await cancelled([]);
    await savedBy(150);
    const sent: PushMessageBatch[] = [];
    let calls = 0;
    const transport: Transport = {
      ...fakeTransport().transport,
      async sendPush(m) {
        if (calls++ === 0) throw new Error("queue down");
        sent.push(m);
      },
    };

    expect(await fanOut(message(t), transport, NOW)).toEqual({
      notified: 150,
    });

    expect(sent).toHaveLength(1);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`trigger ${t.id}`),
      new Error("queue down")
    );
    expect(revalidateTag).toHaveBeenCalledTimes(150);
  });

  // Review Focus 2.
  it("pushes nothing once a fired cancellation is withdrawn", async () => {
    const t = await cancelled(["u1", "u2"]);
    await prisma.pushToken.createMany({
      data: ["u1", "u2"].map((userId) => ({
        userId,
        token: `${userId}-phone`,
        platform: "ios",
      })),
    });
    const { transport, pushed } = fakeTransport();
    await fanOut(message(t), transport, NOW);

    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });
    const pushes: string[][] = [];
    const sender: PushSender = {
      async send(tokens) {
        pushes.push(tokens);
        return tokens.map(() => "ok" as const);
      },
    };
    const counts = await deliverPush(
      pushed.flatMap((b) => b.deliveryIds),
      sender,
      NOW
    );

    expect(counts).toEqual({ sent: 0, skipped: 0, retry: 0, failed: 0 });
    expect(pushes).toEqual([]);
    const statuses = await prisma.delivery.findMany({
      select: { status: true },
    });
    expect(statuses).toEqual([
      { status: "WITHDRAWN" },
      { status: "WITHDRAWN" },
    ]);
    // Inbox items stay.
    expect(await prisma.notification.count()).toBe(2);
  });

  // Review Focus 4.
  it("fans out to 2,000 in one call", async () => {
    const t = await cancelled([]);
    await savedBy(2000);
    const { transport, pushed } = fakeTransport();

    expect(await fanOut(message(t), transport, NOW)).toEqual({
      notified: 2000,
    });

    expect(await prisma.notification.count()).toBe(2000);
    expect(await prisma.delivery.count({ where: { status: "PENDING" } })).toBe(
      2000
    );
    expect(pushed).toHaveLength(20);
    expect(new Set(pushed.flatMap((b) => b.deliveryIds)).size).toBe(2000);
  }, 30_000);
});

// fanOut and withdraw both take the trigger row first, so whichever gets it
// second sees the other's commit: no push is left PENDING for a withdrawn
// trigger, whatever the order.
describe("fanOut racing withdraw", () => {
  const cancel = () =>
    prisma.$transaction((tx) =>
      withdraw(tx, { type: "EVENT_CANCELLED", key: "e1" })
    );

  async function expectAllWithdrawn() {
    const statuses = await prisma.delivery.findMany({
      select: { status: true },
    });
    expect(statuses.filter((d) => d.status !== "WITHDRAWN")).toEqual([]);
  }

  // Holds the trigger row while both start, so they queue on it in this
  // order, then lets them go.
  async function queuedOnTrigger(
    id: string,
    first: () => Promise<unknown>,
    second: () => Promise<unknown>
  ) {
    let started: Promise<unknown[]> = Promise.resolve([]);
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM notification_triggers WHERE id = ${id} FOR UPDATE`;
      const a = first();
      await new Promise((r) => setTimeout(r, 200));
      const b = second();
      await new Promise((r) => setTimeout(r, 200));
      started = Promise.all([a, b]);
    });
    await started;
  }

  it("withdraws the pushes of a fan-out that got the trigger first", async () => {
    const t = await cancelled(["u1", "u2"]);
    const { transport } = fakeTransport();

    await queuedOnTrigger(
      t.id,
      () => fanOut(message(t), transport, NOW),
      cancel
    );

    expect(await prisma.delivery.count()).toBe(2);
    await expectAllWithdrawn();
  });

  it("writes nothing for a fan-out that got the trigger second", async () => {
    const t = await cancelled(["u1", "u2"]);
    const { transport } = fakeTransport();

    await queuedOnTrigger(t.id, cancel, () =>
      fanOut(message(t), transport, NOW)
    );

    expect(await prisma.delivery.count()).toBe(0);
  });

  it("leaves nothing PENDING when they simply run at once", async () => {
    const { transport } = fakeTransport();
    for (let i = 0; i < 10; i++) {
      await prisma.notificationTrigger.deleteMany();
      await prisma.notification.deleteMany();
      await prisma.user.deleteMany();
      await prisma.event.deleteMany();
      await prisma.church.deleteMany();
      const t = await cancelled(["u1", "u2"]);

      await Promise.all([fanOut(message(t), transport, NOW), cancel()]);

      await expectAllWithdrawn();
    }
  });
});
