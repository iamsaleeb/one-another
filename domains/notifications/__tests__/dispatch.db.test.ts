import { prisma } from "@/lib/db";
import { dispatchPending } from "../dispatch";
import type { Transport, TriggerMessage } from "../transport";

const NOW = new Date("2030-06-01T08:00:00.000Z");
const HOUR = 60 * 60_000;
const at = (ms: number) => new Date(NOW.getTime() + ms);

interface Sent {
  m: TriggerMessage;
  opts: { delaySeconds: number; idempotencyKey: string };
}

// Records each trigger message; a trigger whose id `fails` says so throws.
function fakeTransport(fails: (triggerId: string) => boolean = () => false) {
  const sent: Sent[] = [];
  const transport: Transport = {
    async sendTrigger(m, opts) {
      if (fails(m.triggerId)) throw new Error("queue down");
      sent.push({ m, opts });
    },
    async sendPush() {
      throw new Error("not used here");
    },
  };
  return { transport, sent };
}

function make(
  key: string,
  over: { fireAt?: Date; firedAt?: Date; withdrawnAt?: Date } = {}
) {
  return prisma.notificationTrigger.create({
    data: {
      type: "EVENT_CANCELLED",
      key,
      data: { eventId: key },
      fireAt: over.fireAt ?? NOW,
      firedAt: over.firedAt,
      withdrawnAt: over.withdrawnAt,
    },
  });
}

const enqueuedAt = async (id: string) =>
  (await prisma.notificationTrigger.findUniqueOrThrow({ where: { id } }))
    .enqueuedAt;

describe("dispatchPending", () => {
  it("sends a due trigger with no delay", async () => {
    const t = await make("e1", { fireAt: at(-HOUR) });
    const { transport, sent } = fakeTransport();

    expect(await dispatchPending(transport, NOW)).toEqual({ dispatched: 1 });

    const fireAt = at(-HOUR).toISOString();
    expect(sent).toEqual([
      {
        m: { triggerId: t.id, generation: 0, fireAt },
        opts: {
          delaySeconds: 0,
          idempotencyKey: `${t.id}:0:${fireAt}:${NOW.toISOString()}`,
        },
      },
    ]);
    expect(await enqueuedAt(t.id)).toEqual(NOW);
  });

  it("delays one due later by the time until it fires", async () => {
    const t = await make("e1", { fireAt: at(HOUR) });
    const { transport, sent } = fakeTransport();

    await dispatchPending(transport, NOW);

    expect(sent.map((s) => [s.m.triggerId, s.opts.delaySeconds])).toEqual([
      [t.id, 3600],
    ]);
  });

  it("rounds a part second up, so it never arrives early", async () => {
    await make("e1", { fireAt: at(1500) });
    const { transport, sent } = fakeTransport();

    await dispatchPending(transport, NOW);

    expect(sent[0]!.opts.delaySeconds).toBe(2);
  });

  it.each([6.5, 8])("leaves one %s days out for a later run", async (days) => {
    const t = await make("e1", { fireAt: at(days * 24 * HOUR) });
    const { transport, sent } = fakeTransport();

    expect(await dispatchPending(transport, NOW)).toEqual({ dispatched: 0 });

    expect(sent).toEqual([]);
    expect(await enqueuedAt(t.id)).toBeNull();
  });

  it("skips fired and withdrawn triggers", async () => {
    await make("e1", { firedAt: NOW });
    await make("e2", { withdrawnAt: NOW });
    const { transport, sent } = fakeTransport();

    await dispatchPending(transport, NOW);

    expect(sent).toEqual([]);
  });

  it("sends each trigger once", async () => {
    await make("e1");
    const { transport, sent } = fakeTransport();

    await dispatchPending(transport, NOW);
    expect(await dispatchPending(transport, at(1000))).toEqual({
      dispatched: 0,
    });

    expect(sent).toHaveLength(1);
  });

  it("leaves a trigger whose send failed for the next run", async () => {
    const ok = await make("e1");
    const bad = await make("e2");
    const { transport, sent } = fakeTransport((id) => id === bad.id);
    const error = jest.spyOn(console, "error").mockImplementation(() => {});

    expect(await dispatchPending(transport, NOW)).toEqual({ dispatched: 1 });

    expect(error).toHaveBeenCalledWith(
      `Failed to dispatch notification trigger ${bad.id}:`,
      new Error("queue down")
    );

    expect(sent.map((s) => s.m.triggerId)).toEqual([ok.id]);
    expect(await enqueuedAt(ok.id)).toEqual(NOW);
    expect(await enqueuedAt(bad.id)).toBeNull();
  });

  it("does not undo a newer claim after a failed send", async () => {
    const t = await make("e1");
    const later = at(1000);
    // Another run claims it again while this run's send is failing.
    const { transport } = fakeTransport(() => true);
    const slow: Transport = {
      ...transport,
      async sendTrigger(m, opts) {
        await prisma.notificationTrigger.update({
          where: { id: m.triggerId },
          data: { enqueuedAt: later },
        });
        return transport.sendTrigger(m, opts);
      },
    };

    jest.spyOn(console, "error").mockImplementation(() => {});

    await dispatchPending(slow, NOW);

    expect(await enqueuedAt(t.id)).toEqual(later);
  });

  it("sends the rest when unmarking a failed trigger fails too", async () => {
    // More than one batch, the failing trigger first.
    const triggers = [];
    for (let i = 0; i < 25; i++)
      triggers.push(await make(`e${i}`, { fireAt: at(i * 1000) }));
    const [bad, ...rest] = triggers;
    const { transport, sent } = fakeTransport((id) => id === bad!.id);
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    // The database refuses to unmark it.
    await prisma.$executeRawUnsafe(`
      CREATE FUNCTION refuse_unmark() RETURNS trigger AS $$
      BEGIN
        IF NEW.enqueued_at IS NULL AND NEW.key = 'e0' THEN
          RAISE EXCEPTION 'unmark refused';
        END IF;
        RETURN NEW;
      END $$ LANGUAGE plpgsql`);
    await prisma.$executeRawUnsafe(`
      CREATE TRIGGER refuse_unmark BEFORE UPDATE ON notification_triggers
      FOR EACH ROW EXECUTE FUNCTION refuse_unmark()`);

    try {
      expect(await dispatchPending(transport, NOW)).toEqual({
        dispatched: 24,
      });
    } finally {
      await prisma.$executeRawUnsafe(
        "DROP TRIGGER refuse_unmark ON notification_triggers"
      );
      await prisma.$executeRawUnsafe("DROP FUNCTION refuse_unmark()");
    }

    expect(sent.map((s) => s.m.triggerId).sort()).toEqual(
      rest.map((t) => t.id).sort()
    );
    expect(error).toHaveBeenCalledWith(
      `Failed to unmark notification trigger ${bad!.id}:`,
      expect.anything()
    );
  });
});
