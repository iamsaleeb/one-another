// Wrapped so a test can give a type a batch mode.
jest.mock("../registry", () => {
  const actual = jest.requireActual("../registry");
  return { ...actual, definitionOf: jest.fn(actual.definitionOf) };
});

import { prisma } from "@/lib/db";
import { makeUser } from "@/test/db/factories";
import { definitionOf, REGISTRY } from "../registry";
import { trigger, withdraw } from "../triggers";

const HOUR = 60 * 60_000;
const soon = () => new Date(Date.now() + HOUR);
const ENQUEUED = new Date("2030-01-01T00:00:00.000Z");

const row = (key: string) =>
  prisma.notificationTrigger.findUniqueOrThrow({
    where: { type_key: { type: "EVENT_CANCELLED", key } },
  });

function cancel(key: string, fireAt?: Date) {
  return trigger(prisma, {
    type: "EVENT_CANCELLED",
    key,
    data: { eventId: key },
    fireAt,
  });
}

// A trigger that has fanned out to u1, with one delivery per status given.
async function fired(key: string, statuses: Array<"PENDING" | "SENT">) {
  await cancel(key);
  const t = await prisma.notificationTrigger.update({
    where: { type_key: { type: "EVENT_CANCELLED", key } },
    data: { firedAt: new Date(), enqueuedAt: ENQUEUED },
  });
  const users = statuses.map((_, i) => `u${i + 1}`);
  await Promise.all(users.map((id) => makeUser(id)));
  return Promise.all(
    statuses.map((status, i) =>
      prisma.notification.create({
        data: {
          userId: users[i],
          triggerId: t.id,
          generation: t.generation,
          type: t.type,
          data: {},
          deliveries: { create: { channel: "PUSH", status } },
        },
        include: { deliveries: true },
      })
    )
  );
}

describe("trigger", () => {
  it("keeps one row per type and key", async () => {
    await cancel("e1");
    await cancel("e1");

    expect(await prisma.notificationTrigger.count()).toBe(1);
  });

  it("defaults fireAt to now", async () => {
    const before = Date.now();
    await cancel("e1");

    const { fireAt } = await row("e1");
    expect(fireAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(fireAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  // updated_at is a UTC timestamp, as Prisma writes them, whatever the
  // session's time zone.
  it("stamps updatedAt in UTC on insert and on update", async () => {
    const inZone = (zone: string) =>
      prisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL TIME ZONE '${zone}'`);
        await trigger(tx, {
          type: "EVENT_CANCELLED",
          key: "e1",
          data: { eventId: "e1" },
        });
      });
    for (const zone of ["Pacific/Kiritimati", "America/Adak"]) {
      const before = Date.now();
      await inZone(zone);
      const { updatedAt } = await row("e1");
      expect(updatedAt.getTime()).toBeGreaterThanOrEqual(before);
      expect(updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
    }
  });

  it("revives a fired row as a new generation", async () => {
    await fired("e1", []);
    const at = soon();

    await trigger(prisma, {
      type: "EVENT_CANCELLED",
      key: "e1",
      data: { eventId: "e2" },
      fireAt: at,
    });

    expect(await row("e1")).toMatchObject({
      generation: 1,
      firedAt: null,
      withdrawnAt: null,
      enqueuedAt: null,
      fireAt: at,
      data: { eventId: "e2" },
    });
  });

  it("keeps enqueuedAt on an unfired row whose fireAt is unchanged", async () => {
    const at = soon();
    await cancel("e1", at);
    await prisma.notificationTrigger.updateMany({
      data: { enqueuedAt: ENQUEUED },
    });

    await trigger(prisma, {
      type: "EVENT_CANCELLED",
      key: "e1",
      data: { eventId: "e9" },
      fireAt: new Date(at),
    });

    expect(await row("e1")).toMatchObject({
      enqueuedAt: ENQUEUED,
      generation: 0,
      data: { eventId: "e9" },
    });
  });

  it("clears enqueuedAt when an unfired row's fireAt moves", async () => {
    const at = soon();
    await cancel("e1", at);
    await prisma.notificationTrigger.updateMany({
      data: { enqueuedAt: ENQUEUED },
    });
    const moved = new Date(at.getTime() + HOUR);

    await cancel("e1", moved);

    expect(await row("e1")).toMatchObject({
      enqueuedAt: null,
      fireAt: moved,
      generation: 0,
    });
  });

  it("revives a withdrawn row and queues it again", async () => {
    const at = soon();
    await cancel("e1", at);
    await prisma.notificationTrigger.updateMany({
      data: { enqueuedAt: ENQUEUED, withdrawnAt: new Date() },
    });

    await cancel("e1", at);

    expect(await row("e1")).toMatchObject({
      withdrawnAt: null,
      enqueuedAt: null,
      generation: 0,
    });
  });

  it("throws on data that does not fit the type", async () => {
    await expect(
      trigger(prisma, {
        type: "EVENT_CANCELLED",
        key: "e1",
        // @ts-expect-error: the wrong shape on purpose
        data: { seriesId: "s1" },
      })
    ).rejects.toThrow(/EVENT_CANCELLED/);
    expect(await prisma.notificationTrigger.count()).toBe(0);
  });

  it("commits outside a request, where dispatch cannot be scheduled", async () => {
    await prisma.$transaction((tx) =>
      trigger(tx, {
        type: "EVENT_CANCELLED",
        key: "e1",
        data: { eventId: "e1" },
      })
    );

    expect(await row("e1")).toMatchObject({ data: { eventId: "e1" } });
  });

  it("leaves nothing when the caller's transaction rolls back", async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await trigger(tx, {
          type: "EVENT_CANCELLED",
          key: "e1",
          data: { eventId: "e1" },
        });
        throw new Error("rolled back");
      })
    ).rejects.toThrow("rolled back");

    expect(await prisma.notificationTrigger.count()).toBe(0);
  });
});

describe("trigger batching", () => {
  const T1 = new Date("2030-01-01T01:00:00.000Z");
  const T2 = new Date("2030-01-01T02:00:00.000Z");
  const T3 = new Date("2030-01-01T03:00:00.000Z");

  afterEach(() => {
    jest.mocked(definitionOf).mockImplementation((type) => REGISTRY[type]);
  });

  // No type batches yet, so one is given a mode here.
  function batching(batch: "debounce" | "window") {
    const definition = { ...REGISTRY.EVENT_CANCELLED, batch };
    jest.mocked(definitionOf).mockReturnValue(definition);
  }

  const call = (eventId: string, fireAt: Date, actorId?: string) =>
    trigger(prisma, {
      type: "EVENT_CANCELLED",
      key: "e1",
      data: { eventId },
      fireAt,
      actorId,
    });

  const enqueue = () =>
    prisma.notificationTrigger.updateMany({ data: { enqueuedAt: ENQUEUED } });

  it("replace is today's behaviour", async () => {
    await call("a", T1);
    await call("b", T2);

    expect(await row("e1")).toMatchObject({
      data: { eventId: "b" },
      fireAt: T2,
      generation: 0,
    });
  });

  it("debounce keeps the first data and moves fireAt while pending", async () => {
    batching("debounce");
    await call("a", T1);
    await enqueue();

    await call("b", T2);

    expect(await row("e1")).toMatchObject({
      data: { eventId: "a" },
      fireAt: T2,
      enqueuedAt: null,
      generation: 0,
    });
  });

  it("window keeps the first data and fireAt while pending", async () => {
    batching("window");
    await call("a", T1);
    await enqueue();

    await call("b", T2);

    expect(await row("e1")).toMatchObject({
      data: { eventId: "a" },
      fireAt: T1,
      enqueuedAt: ENQUEUED,
      generation: 0,
    });
  });

  it.each(["debounce", "window"] as const)(
    "a batched trigger that has fired starts a new %s",
    async (mode) => {
      batching(mode);
      await call("a", T1);
      await prisma.notificationTrigger.updateMany({
        data: { firedAt: new Date(), enqueuedAt: ENQUEUED },
      });

      await call("b", T3);

      expect(await row("e1")).toMatchObject({
        data: { eventId: "b" },
        fireAt: T3,
        firedAt: null,
        enqueuedAt: null,
        generation: 1,
      });
    }
  );

  it.each(["debounce", "window"] as const)(
    "a withdrawn %s trigger is revived with the new data and fireAt",
    async (mode) => {
      batching(mode);
      await call("a", T1);
      await prisma.notificationTrigger.updateMany({
        data: { withdrawnAt: new Date(), enqueuedAt: ENQUEUED },
      });

      await call("b", T2);

      expect(await row("e1")).toMatchObject({
        data: { eventId: "b" },
        fireAt: T2,
        withdrawnAt: null,
        enqueuedAt: null,
        generation: 0,
      });
    }
  );

  it("actor_id is overwritten on every call", async () => {
    batching("window");
    const actor = async () => (await row("e1")).actorId;

    await call("a", T1, "u1");
    expect(await actor()).toBe("u1");
    await call("b", T2, "u2");
    expect(await actor()).toBe("u2");
    await call("c", T3);
    expect(await actor()).toBeNull();
  });
});

describe("withdraw", () => {
  it("withdraws an unfired trigger", async () => {
    await cancel("e1", soon());

    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });

    expect((await row("e1")).withdrawnAt).not.toBeNull();
  });

  it("withdraws several keys and keeps the first withdrawal time", async () => {
    await Promise.all(["e1", "e2", "e3"].map((k) => cancel(k, soon())));
    const first = new Date("2029-01-01T00:00:00.000Z");
    await prisma.notificationTrigger.update({
      where: { type_key: { type: "EVENT_CANCELLED", key: "e1" } },
      data: { withdrawnAt: first },
    });

    await withdraw(prisma, { type: "EVENT_CANCELLED", key: ["e1", "e2"] });

    expect((await row("e1")).withdrawnAt).toEqual(first);
    expect((await row("e2")).withdrawnAt).not.toBeNull();
    expect((await row("e3")).withdrawnAt).toBeNull();
  });

  it("stops a fired trigger's pending pushes and leaves sent ones", async () => {
    const [pending, sent] = await fired("e1", ["PENDING", "SENT"]);

    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });

    const status = async (id: string) =>
      (await prisma.delivery.findUniqueOrThrow({ where: { id } })).status;
    expect(await status(pending.deliveries[0].id)).toBe("WITHDRAWN");
    expect(await status(sent.deliveries[0].id)).toBe("SENT");
    // The inbox items stay.
    expect(await prisma.notification.count()).toBe(2);
  });

  it("leaves an earlier generation's pending pushes alone", async () => {
    const [old] = await fired("e1", ["PENDING"]);
    await cancel("e1");
    await prisma.notificationTrigger.updateMany({
      data: { firedAt: new Date() },
    });

    await withdraw(prisma, { type: "EVENT_CANCELLED", key: "e1" });

    expect(
      (
        await prisma.delivery.findUniqueOrThrow({
          where: { id: old.deliveries[0].id },
        })
      ).status
    ).toBe("PENDING");
  });

  it("leaves other types with the same key alone", async () => {
    await cancel("e1", soon());
    await withdraw(prisma, { type: "NEW_SERIES_SESSION", key: "e1" });

    expect((await row("e1")).withdrawnAt).toBeNull();
  });
});
