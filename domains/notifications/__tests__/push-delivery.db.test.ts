jest.mock("@vercel/functions", () => ({ metric: jest.fn() }));

import { formatInZone } from "@/lib/datetime";
import type { NotificationType, Prisma } from "@prisma/client";
import { metric } from "@vercel/functions";
import { prisma } from "@/lib/db";
import { makeUser } from "@/test/db/factories";
import { deliverPush, MAX_ATTEMPTS } from "../push-delivery";
import type { PushMessage, PushSender, TokenResult } from "../push";

const NOW = new Date("2030-06-01T08:00:00.000Z");
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

// Records every push; each token answers as `answer` says.
function fakeSender(
  answer: (token: string) => TokenResult | "throw" = () => "ok",
  delayMs = 0
) {
  const pushes: Array<{ tokens: string[]; message: PushMessage }> = [];
  const sender: PushSender = {
    async send(tokens, message) {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
      const results = tokens.map(answer);
      if (results.includes("throw")) throw new Error("FCM down");
      pushes.push({ tokens, message });
      return results as TokenResult[];
    },
  };
  return { sender, pushes };
}

let seq = 0;
// A fanned-out notification for the user with one push delivery.
async function pending(
  userId: string,
  over: {
    type?: NotificationType;
    data?: Prisma.InputJsonValue;
    status?: "PENDING" | "WITHDRAWN";
    claimedUntil?: Date;
    attempts?: number;
  } = {}
) {
  const n = ++seq;
  const type = over.type ?? "EVENT_CANCELLED";
  const t = await prisma.notificationTrigger.create({
    data: {
      type,
      key: `k${n}`,
      data: {},
      fireAt: NOW,
      firedAt: NOW,
    },
  });
  const notification = await prisma.notification.create({
    data: {
      id: `n${n}`,
      userId,
      triggerId: t.id,
      generation: 0,
      type,
      data: over.data ?? {
        eventId: "e1",
        eventTitle: "Sunday Worship",
        reason: null,
      },
      deliveries: {
        create: {
          id: `d${n}`,
          channel: "PUSH",
          status: over.status,
          claimedUntil: over.claimedUntil,
          attempts: over.attempts,
        },
      },
    },
  });
  return { notificationId: notification.id, id: `d${n}` };
}

function token(userId: string, value = `${userId}-phone`) {
  return prisma.pushToken.create({
    data: { userId, token: value, platform: "ios" },
  });
}

const row = (id: string) =>
  prisma.delivery.findUniqueOrThrow({ where: { id } });

const NONE = { sent: 0, skipped: 0, retry: 0, failed: 0 };

beforeEach(async () => {
  jest.clearAllMocks();
  seq = 0;
  await Promise.all(["u1", "u2"].map((id) => makeUser(id)));
  await token("u1");
});

describe("deliverPush", () => {
  it("pushes once to all the user's tokens and marks it sent", async () => {
    await token("u1", "u1-tablet");
    const d = await pending("u1");
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, NOW)).toEqual({
      ...NONE,
      sent: 1,
    });

    expect(pushes).toHaveLength(1);
    expect([...pushes[0]!.tokens].sort()).toEqual(["u1-phone", "u1-tablet"]);
    expect(pushes[0]!.message).toEqual({
      title: "Sunday Worship",
      body: "Cancelled",
      data: {
        url: "/events/e1",
        type: "EVENT_CANCELLED",
        notificationId: d.notificationId,
      },
    });
    expect(await row(d.id)).toMatchObject({
      status: "SENT",
      sentAt: expect.any(Date),
      claimedUntil: null,
      attempts: 1,
    });
  });

  it("skips without a push when the user turned push off", async () => {
    await prisma.notificationPreference.create({
      data: { userId: "u1", type: "EVENT_CANCELLED", enabled: false },
    });
    const d = await pending("u1");
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, NOW)).toEqual({
      ...NONE,
      skipped: 1,
    });
    expect(pushes).toEqual([]);
    expect(await row(d.id)).toMatchObject({
      status: "SKIPPED",
      claimedUntil: null,
    });
  });

  it("skips a user with no device", async () => {
    const d = await pending("u2");
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, NOW)).toEqual({
      ...NONE,
      skipped: 1,
    });
    expect(pushes).toEqual([]);
    expect((await row(d.id)).status).toBe("SKIPPED");
  });

  it("skips a reminder for an Event that has started", async () => {
    const reminder = (minutes: number) =>
      pending("u1", {
        type: "EVENT_REMINDER",
        data: {
          eventId: "e1",
          eventTitle: "Sunday Worship",
          hours: 2,
          eventDatetime: later(minutes).toISOString(),
          timezone: null,
          location: null,
        },
      });
    const late = await reminder(-5);
    const onTime = await reminder(120);
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([late.id, onTime.id], sender, NOW)).toEqual({
      ...NONE,
      sent: 1,
      skipped: 1,
    });
    expect(pushes.map((p) => p.message.body)).toEqual([
      `Starts in 2 hours · ${formatInZone(later(120), null)}`,
    ]);
    expect((await row(late.id)).status).toBe("SKIPPED");
    expect((await row(onTime.id)).status).toBe("SENT");
  });

  it("releases a failed push for a retry", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const d = await pending("u1");
    const { sender } = fakeSender(() => "throw");

    expect(await deliverPush([d.id], sender, NOW)).toEqual({
      ...NONE,
      retry: 1,
    });
    expect(await row(d.id)).toMatchObject({
      status: "PENDING",
      claimedUntil: null,
      attempts: 1,
      lastError: "FCM down",
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`failed to push delivery ${d.id}`),
      expect.objectContaining({ message: "FCM down" })
    );

    // Released, so the retry can claim it at once.
    const ok = fakeSender();
    expect(await deliverPush([d.id], ok.sender, NOW)).toEqual({
      ...NONE,
      sent: 1,
    });
    expect((await row(d.id)).attempts).toBe(2);
  });

  it("retries when every device failed", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const d = await pending("u1");

    expect(
      await deliverPush([d.id], fakeSender(() => "failed").sender, NOW)
    ).toEqual({ ...NONE, retry: 1 });
    expect((await row(d.id)).status).toBe("PENDING");
    expect(error).toHaveBeenCalled();
  });

  it("gives up on the last attempt", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const d = await pending("u1");
    const { sender } = fakeSender(() => "throw");

    let result = NONE;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      result = await deliverPush([d.id], sender, NOW);
    }

    expect(result).toEqual({ ...NONE, failed: 1 });
    expect(await row(d.id)).toMatchObject({
      status: "FAILED",
      attempts: MAX_ATTEMPTS,
      claimedUntil: null,
      lastError: "FCM down",
    });
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining(`giving up on delivery ${d.id}`)
    );
  });

  it("treats a hung push as a failure", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const d = await pending("u1");
    const hung: PushSender = { send: () => new Promise(() => {}) };

    expect(await deliverPush([d.id], hung, NOW, 50)).toEqual({
      ...NONE,
      retry: 1,
    });
    expect((await row(d.id)).lastError).toBe("push timed out after 50ms");
    expect(error).toHaveBeenCalled();
  });

  it("fails a snapshot that does not parse without retrying it", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const d = await pending("u1", { data: { eventId: "e1" } });
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, NOW)).toEqual({
      ...NONE,
      failed: 1,
    });
    expect(pushes).toEqual([]);
    expect(await row(d.id)).toMatchObject({
      status: "FAILED",
      claimedUntil: null,
      lastError: expect.stringContaining("eventTitle"),
    });
    expect(error).toHaveBeenCalled();
  });

  it("does not push a withdrawn delivery", async () => {
    const d = await pending("u1", { status: "WITHDRAWN" });
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, NOW)).toEqual(NONE);
    expect(pushes).toEqual([]);
    expect(await row(d.id)).toMatchObject({ status: "WITHDRAWN", attempts: 0 });
  });

  it("keeps a delivery withdrawn mid-send withdrawn", async () => {
    const d = await pending("u1");
    const sender: PushSender = {
      async send(tokens) {
        await prisma.delivery.update({
          where: { id: d.id },
          data: { status: "WITHDRAWN" },
        });
        return tokens.map(() => "ok" as const);
      },
    };

    expect(await deliverPush([d.id], sender, NOW)).toEqual(NONE);
    expect((await row(d.id)).status).toBe("WITHDRAWN");
  });

  it("does not push a delivery withdrawn before its batch", async () => {
    // One full batch, then one more.
    const first = [];
    for (let i = 0; i < 20; i++) first.push(await pending("u1"));
    const last = await pending("u1");
    const { sender: ok } = fakeSender();
    let pushed = 0;
    const sender: PushSender = {
      async send(tokens, message) {
        if (pushed++ === 0)
          await prisma.delivery.update({
            where: { id: last.id },
            data: { status: "WITHDRAWN" },
          });
        return ok.send(tokens, message);
      },
    };

    expect(
      await deliverPush(
        [...first, last].map((d) => d.id),
        sender,
        NOW
      )
    ).toEqual({ ...NONE, sent: 20 });
    expect(pushed).toBe(20);
    expect((await row(last.id)).status).toBe("WITHDRAWN");
  });

  it("counts a push as sent when any device got it, and prunes dead tokens", async () => {
    await token("u1", "u1-old");
    await token("u1", "u1-broken");
    const d = await pending("u1");
    const { sender } = fakeSender((t) =>
      t === "u1-old" ? "stale" : t === "u1-broken" ? "failed" : "ok"
    );

    expect((await deliverPush([d.id], sender, NOW)).sent).toBe(1);
    expect(
      (await prisma.pushToken.findMany({ orderBy: { token: "asc" } })).map(
        (t) => t.token
      )
    ).toEqual(["u1-broken", "u1-phone"]);
  });

  it("counts a push as sent when every token is gone", async () => {
    const d = await pending("u1");

    expect(
      (await deliverPush([d.id], fakeSender(() => "stale").sender, NOW)).sent
    ).toBe(1);
    expect((await row(d.id)).status).toBe("SENT");
    expect(await prisma.pushToken.count()).toBe(0);
  });

  it("pushes once when called twice with the same ids", async () => {
    const d = await pending("u1");
    const { sender, pushes } = fakeSender(() => "ok", 20);

    const runs = await Promise.all([
      deliverPush([d.id], sender, NOW),
      deliverPush([d.id], sender, NOW),
    ]);
    await deliverPush([d.id], sender, NOW);

    expect(pushes).toHaveLength(1);
    expect(runs.reduce((sum, r) => sum + r.sent, 0)).toBe(1);
  });

  it("leaves a delivery another run holds until its lease expires", async () => {
    const d = await pending("u1", { claimedUntil: later(2), attempts: 1 });
    const { sender, pushes } = fakeSender();

    expect(await deliverPush([d.id], sender, later(1))).toEqual(NONE);
    expect(pushes).toHaveLength(0);

    expect((await deliverPush([d.id], sender, later(3))).sent).toBe(1);
    expect(await row(d.id)).toMatchObject({ status: "SENT", attempts: 2 });
  });

  it("reports each outcome it reached as a metric", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const sent = await pending("u1");
    await deliverPush([sent.id], fakeSender().sender, NOW);
    expect(jest.mocked(metric).mock.calls).toEqual([
      ["notifications.push", 1, { outcome: "sent" }],
    ]);
    jest.mocked(metric).mockClear();

    const retry = await pending("u1");
    const failed = await pending("u1", { attempts: MAX_ATTEMPTS - 1 });
    const skipped = await pending("u2");
    await deliverPush(
      [retry.id, failed.id, skipped.id],
      fakeSender(() => "throw").sender,
      NOW
    );

    expect(jest.mocked(metric).mock.calls).toEqual([
      ["notifications.push", 1, { outcome: "skipped" }],
      ["notifications.push", 1, { outcome: "retry" }],
      ["notifications.push", 1, { outcome: "failed" }],
    ]);
  });
});
