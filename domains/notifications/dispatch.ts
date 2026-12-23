import "server-only";
import { after } from "next/server";
import { prisma } from "@/lib/db";
import { getTransport, type Transport } from "./transport";

const CLAIM_LIMIT = 500;
// How far ahead a trigger is put on the queue; later ones wait for a later run
// (the sweeper's). A day short of the queue's seven-day retention, so a
// delayed message always has a day left for retries.
export const DISPATCH_HORIZON_MS = 6 * 24 * 60 * 60_000;
const CONCURRENCY = 20;

interface Claimed {
  id: string;
  generation: number;
  fireAt: Date;
}

// Claims what needs a queue message, soonest first. SKIP LOCKED lets
// concurrent runs take disjoint batches, and passes over a trigger whose
// writer has not committed yet: that writer's own dispatch picks it up.
async function claimPending(now: Date): Promise<Claimed[]> {
  const rows = await prisma.$queryRaw<Claimed[]>`
    UPDATE notification_triggers
    SET enqueued_at = ${now}
    WHERE id IN (
      SELECT id FROM notification_triggers
      WHERE enqueued_at IS NULL
        AND fired_at IS NULL
        AND withdrawn_at IS NULL
        AND fire_at <= ${new Date(now.getTime() + DISPATCH_HORIZON_MS)}
      ORDER BY fire_at
      LIMIT ${CLAIM_LIMIT}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id, generation, fire_at AS "fireAt"`;
  // RETURNING does not keep the subquery's order.
  return rows.sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime());
}

// Puts pending triggers on the queue. A trigger is marked before it is sent,
// so two runs never send it twice; a send that fails unmarks it for the next
// run. The idempotency key names one claim of one fireAt of one generation: a
// retried send of the same claim is dropped by the queue, while a moved or
// revived trigger gets a new one (the fan-out consumer drops the stale
// message). The claim time is in it because the queue remembers a key for up
// to a day: the sweeper's re-send of a lost message is a new claim, and must
// not be dropped as a repeat of the old one.
export async function dispatchPending(
  transport: Transport = getTransport(),
  now = new Date()
): Promise<{ dispatched: number }> {
  const claimed = await claimPending(now);
  let dispatched = 0;

  async function dispatch(t: Claimed) {
    const fireAt = t.fireAt.toISOString();
    try {
      await transport.sendTrigger(
        { triggerId: t.id, generation: t.generation, fireAt },
        {
          delaySeconds: Math.max(
            0,
            Math.ceil((t.fireAt.getTime() - now.getTime()) / 1000)
          ),
          idempotencyKey: `${t.id}:${t.generation}:${fireAt}:${now.toISOString()}`,
        }
      );
      dispatched++;
    } catch (err) {
      console.error(`Failed to dispatch notification trigger ${t.id}:`, err);
      // Only this run's mark: a trigger moved or claimed again since is not
      // this run's to unmark. If unmarking fails too, the trigger waits for
      // the sweeper's overdue pass; the rest of the batch still goes out.
      try {
        await prisma.notificationTrigger.updateMany({
          where: { id: t.id, enqueuedAt: now },
          data: { enqueuedAt: null },
        });
      } catch (resetErr) {
        console.error(
          `Failed to unmark notification trigger ${t.id}:`,
          resetErr
        );
      }
    }
  }

  for (let i = 0; i < claimed.length; i += CONCURRENCY) {
    // Settled, not all: one trigger's failure must not strand the rest,
    // which are already marked and would otherwise wait for their fire time.
    await Promise.allSettled(claimed.slice(i, i + CONCURRENCY).map(dispatch));
  }
  return { dispatched };
}

// Dispatches once the response is done, which is after the caller's
// transaction has committed; a rolled-back one leaves nothing to find.
// Outside a request (scripts, tests) there is nothing to wait for and `after`
// throws: the sweeper dispatches instead. Any other failure (no waitUntil, a
// broken request context) is a deployment fault and must not pass silently.
export function requestDispatch(): void {
  try {
    after(() => dispatchPending());
  } catch (err) {
    // Matches the message thrown in next/dist/server/after/after.js. If a
    // Next upgrade rewords it, "commits outside a request, where dispatch
    // cannot be scheduled" in __tests__/triggers.db.test.ts fails: it calls
    // the real `after`.
    if (
      err instanceof Error &&
      err.message.includes("`after` was called outside a request scope")
    )
      return;
    throw err;
  }
}
