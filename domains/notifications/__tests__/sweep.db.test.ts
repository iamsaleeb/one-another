jest.mock("@vercel/functions", () => ({ metric: jest.fn() }));

import { metric } from "@vercel/functions";
import { prisma } from "@/lib/db";
import { makeUser } from "@/test/db/factories";
import { sweep } from "../sweep";
import type { PushMessageBatch, Transport, TriggerMessage } from "../transport";

const NOW = new Date("2030-06-01T08:00:00.000Z");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const at = (ms: number) => new Date(NOW.getTime() + ms);

interface Sent {
  m: TriggerMessage;
  opts: { delaySeconds: number; idempotencyKey: string };
}

function fakeTransport() {
  const sent: Sent[] = [];
  const pushed: PushMessageBatch[] = [];
  const transport: Transport = {
    async sendTrigger(m, opts) {
      sent.push({ m, opts });
    },
    async sendPush(m) {
      pushed.push(m);
    },
  };
  return { transport, sent, pushed };
}

// Each run logs its counts.
let info: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  info = jest.spyOn(console, "info").mockImplementation(() => {});
});

let seq = 0;
function trigger(over: {
  fireAt: Date;
  enqueuedAt?: Date;
  firedAt?: Date;
  withdrawnAt?: Date;
}) {
  const n = ++seq;
  return prisma.notificationTrigger.create({
    data: {
      type: "EVENT_CANCELLED",
      key: `k${n}`,
      data: { eventId: `e${n}` },
      ...over,
    },
  });
}

// A fired trigger's notification with one push delivery.
async function delivery(over: {
  createdAt: Date;
  status?: "PENDING" | "SENT";
  claimedUntil?: Date;
}) {
  const n = ++seq;
  await makeUser(`u${n}`);
  const t = await trigger({ fireAt: over.createdAt, firedAt: over.createdAt });
  await prisma.notification.create({
    data: {
      userId: `u${n}`,
      triggerId: t.id,
      generation: 0,
      type: "EVENT_CANCELLED",
      data: {},
      deliveries: { create: { id: `d${n}`, channel: "PUSH", ...over } },
    },
  });
  return `d${n}`;
}

describe("sweep", () => {
  it("re-sends a trigger whose message was lost", async () => {
    const t = await trigger({
      fireAt: at(-20 * MINUTE),
      enqueuedAt: at(-20 * MINUTE),
    });
    const { transport, sent } = fakeTransport();

    expect(await sweep(transport, NOW)).toEqual({
      redispatched: 1,
      dispatched: 1,
      repushed: 0,
    });

    expect(sent.map((s) => [s.m.triggerId, s.opts.delaySeconds])).toEqual([
      [t.id, 0],
    ]);
    // A new claim, so the queue does not drop it as a repeat of the lost one.
    const fireAt = at(-20 * MINUTE).toISOString();
    expect(sent[0]!.opts.idempotencyKey).toBe(
      `${t.id}:0:${fireAt}:${NOW.toISOString()}`
    );
  });

  it("leaves one only just overdue to its own message", async () => {
    await trigger({ fireAt: at(-5 * MINUTE), enqueuedAt: at(-5 * MINUTE) });
    const { transport, sent } = fakeTransport();

    expect(await sweep(transport, NOW)).toEqual({
      redispatched: 0,
      dispatched: 0,
      repushed: 0,
    });
    expect(sent).toEqual([]);
  });

  it("leaves an overdue one sent only a minute ago to that message", async () => {
    const t = await trigger({
      fireAt: at(-20 * MINUTE),
      enqueuedAt: at(-MINUTE),
    });
    const { transport, sent } = fakeTransport();

    expect((await sweep(transport, NOW)).redispatched).toBe(0);
    expect(sent).toEqual([]);
    expect(
      (
        await prisma.notificationTrigger.findUniqueOrThrow({
          where: { id: t.id },
        })
      ).enqueuedAt
    ).toEqual(at(-MINUTE));
  });

  it("leaves withdrawn triggers alone", async () => {
    await trigger({
      fireAt: at(-20 * MINUTE),
      enqueuedAt: at(-20 * MINUTE),
      withdrawnAt: at(-10 * MINUTE),
    });
    const { transport, sent } = fakeTransport();

    expect((await sweep(transport, NOW)).redispatched).toBe(0);
    expect(sent).toEqual([]);
  });

  it("leaves fired triggers alone", async () => {
    await trigger({
      fireAt: at(-20 * MINUTE),
      enqueuedAt: at(-20 * MINUTE),
      firedAt: at(-20 * MINUTE),
    });
    const { transport, sent } = fakeTransport();

    expect((await sweep(transport, NOW)).redispatched).toBe(0);
    expect(sent).toEqual([]);
  });

  it("sends a trigger that has come within the horizon", async () => {
    const t = await trigger({ fireAt: at(6 * DAY) });
    const { transport, sent } = fakeTransport();

    expect((await sweep(transport, NOW)).dispatched).toBe(1);

    expect(sent.map((s) => [s.m.triggerId, s.opts.delaySeconds])).toEqual([
      [t.id, (6 * DAY) / 1000],
    ]);
  });

  it("re-sends push deliveries stuck PENDING", async () => {
    const stuck = await delivery({ createdAt: at(-20 * MINUTE) });
    const expired = await delivery({
      createdAt: at(-20 * MINUTE),
      claimedUntil: at(-MINUTE),
    });
    await delivery({ createdAt: at(-5 * MINUTE) });
    await delivery({ createdAt: at(-20 * MINUTE), status: "SENT" });
    await delivery({
      createdAt: at(-20 * MINUTE),
      claimedUntil: at(MINUTE),
    });
    const { transport, pushed } = fakeTransport();

    expect((await sweep(transport, NOW)).repushed).toBe(2);

    expect(pushed).toHaveLength(1);
    expect(pushed[0]!.deliveryIds.sort()).toEqual([stuck, expired].sort());
  });

  it("re-sends them in batches of 100", async () => {
    for (let i = 0; i < 101; i++)
      await delivery({ createdAt: at(-20 * MINUTE) });
    const { transport, pushed } = fakeTransport();

    expect((await sweep(transport, NOW)).repushed).toBe(101);

    expect(pushed.map((p) => p.deliveryIds.length)).toEqual([100, 1]);
  });

  it("counts only the batches that were sent", async () => {
    await delivery({ createdAt: at(-20 * MINUTE) });
    const { transport } = fakeTransport();
    transport.sendPush = async () => {
      throw new Error("queue down");
    };
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    expect((await sweep(transport, NOW)).repushed).toBe(0);
    expect(error).toHaveBeenCalledWith(
      "[sweep] Failed to re-send a push batch:",
      expect.any(Error)
    );
  });

  it("reports its counts as metrics and in the log", async () => {
    await trigger({ fireAt: at(-20 * MINUTE), enqueuedAt: at(-20 * MINUTE) });
    await delivery({ createdAt: at(-20 * MINUTE) });
    await delivery({ createdAt: at(-20 * MINUTE) });
    const { transport } = fakeTransport();

    const result = await sweep(transport, NOW);

    expect(jest.mocked(metric).mock.calls).toEqual([
      ["notifications.sweep", 1, { outcome: "redispatched" }],
      ["notifications.sweep", 1, { outcome: "dispatched" }],
      ["notifications.sweep", 2, { outcome: "repushed" }],
    ]);
    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith("[sweep]", result);
  });
});
