import "server-only";
import { metric } from "@vercel/functions";
import { prisma } from "@/lib/db";
import { dispatchPending } from "./dispatch";
import { getTransport, type Transport } from "./transport";

// What the 15-minute schedule runs: the safety net under the queues. Overdue
// triggers and stuck pushes are ones whose message was lost, expired or given
// up on; both consumers are safe to run twice, so sending again is harmless.
// It is also how triggers past dispatch's horizon reach the queue.
const OVERDUE_MS = 15 * 60_000;
const PUSH_BATCH = 100;
// Stuck pushes taken per run, oldest first; the rest wait for the next.
const STUCK_LIMIT = 5000;

export async function sweep(
  transport: Transport = getTransport(),
  now = new Date()
): Promise<{ redispatched: number; dispatched: number; repushed: number }> {
  const overdue = new Date(now.getTime() - OVERDUE_MS);

  // Unmarked, so the dispatch below claims and sends them again, under a new
  // idempotency key. Not one sent lately: its message may still be on its way
  // or waiting out a retry.
  const { count: redispatched } = await prisma.notificationTrigger.updateMany({
    where: {
      firedAt: null,
      withdrawnAt: null,
      enqueuedAt: { lt: overdue },
      fireAt: { lt: overdue },
    },
    data: { enqueuedAt: null },
  });

  const { dispatched } = await dispatchPending(transport, now);

  // Not ones a push run still holds: that run settles them.
  const stuck = await prisma.delivery.findMany({
    where: {
      channel: "PUSH",
      status: "PENDING",
      createdAt: { lt: overdue },
      OR: [{ claimedUntil: null }, { claimedUntil: { lt: now } }],
    },
    orderBy: { createdAt: "asc" },
    take: STUCK_LIMIT,
    select: { id: true },
  });
  const batches: string[][] = [];
  for (let i = 0; i < stuck.length; i += PUSH_BATCH)
    batches.push(stuck.slice(i, i + PUSH_BATCH).map((d) => d.id));
  const results = await Promise.allSettled(
    batches.map((deliveryIds) => transport.sendPush({ deliveryIds }))
  );
  let repushed = 0;
  results.forEach((r, i) => {
    if (r.status === "fulfilled") repushed += batches[i]?.length ?? 0;
    else console.error("[sweep] Failed to re-send a push batch:", r.reason);
  });

  const result = { redispatched, dispatched, repushed };
  for (const [outcome, count] of Object.entries(result))
    metric("notifications.sweep", count, { outcome });
  // One line per run in the logs, beside the metrics: not a warning.
  // eslint-disable-next-line no-console -- the sweeper's run summary
  console.info("[sweep]", result);
  return result;
}
