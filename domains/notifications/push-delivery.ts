import "server-only";
import { metric } from "@vercel/functions";
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pushDisabled } from "./preferences";
import { firebaseSender, type PushSender } from "./push";
import { definitionOf } from "./registry";

// What the notification-push consumer runs. Queue messages are at-least-once
// and may overlap, so a run claims its deliveries first: a claimed delivery
// belongs to one run until its lease expires, and a run that crashes leaves
// its leases to expire. A run only marks deliveries it still holds and that
// are still PENDING, so one withdrawn mid-send stays WITHDRAWN.
const LEASE_MS = 2 * 60_000;
// After this many attempts a push is given up on; the notification still
// shows in the inbox.
export const MAX_ATTEMPTS = 5;
const CONCURRENCY = 20;
// A hung push fails like any other and is retried, instead of stalling its
// batch until the route times out. A slow push that lands after this may be
// sent again: delivery is at-least-once.
const SEND_TIMEOUT_MS = 10_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`push timed out after ${ms}ms`)),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

interface Claimed {
  id: string;
  attempts: number;
  notificationId: string;
  userId: string;
  type: NotificationType;
  data: unknown;
}

// Only PENDING deliveries nobody holds. One statement, so two runs given the
// same ids cannot both take one.
function claim(ids: string[], now: Date, leaseUntil: Date) {
  return prisma.$queryRaw<Claimed[]>`
    WITH claimed AS (
      UPDATE notification_deliveries
      SET claimed_until = ${leaseUntil}, attempts = attempts + 1
      WHERE id = ANY(${ids})
        AND channel = 'PUSH'
        AND status = 'PENDING'
        AND (claimed_until IS NULL OR claimed_until < ${now})
      RETURNING id, attempts, notification_id
    )
    SELECT c.id, c.attempts, n.id AS "notificationId", n.user_id AS "userId",
      n.type::text AS type, n.data
    FROM claimed c
    JOIN notifications n ON n.id = c.notification_id`;
}

type Outcome =
  | { kind: "sent" | "skipped" }
  // poison: the snapshot will never parse, so retrying is pointless.
  | { kind: "retry" | "poison"; error: string };

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export async function deliverPush(
  deliveryIds: string[],
  sender: PushSender = firebaseSender,
  now = new Date(),
  sendTimeoutMs = SEND_TIMEOUT_MS
): Promise<{ sent: number; skipped: number; retry: number; failed: number }> {
  const counts = { sent: 0, skipped: 0, retry: 0, failed: 0 };
  if (deliveryIds.length === 0) return counts;
  const leaseUntil = new Date(now.getTime() + LEASE_MS);
  const claimed = await claim(deliveryIds, now, leaseUntil);
  if (claimed.length === 0) return counts;

  const userIds = [...new Set(claimed.map((d) => d.userId))];
  const [disabled, tokenRows] = await Promise.all([
    pushDisabled(prisma, claimed),
    prisma.pushToken.findMany({
      where: { userId: { in: userIds } },
      select: { userId: true, token: true },
    }),
  ]);
  const tokensByUser = new Map<string, string[]>();
  for (const { userId, token } of tokenRows) {
    tokensByUser.set(userId, [...(tokensByUser.get(userId) ?? []), token]);
  }

  const stale = new Set<string>();

  async function deliver(d: Claimed): Promise<Outcome> {
    const definition = definitionOf(d.type);
    const snapshot = definition.snapshot.safeParse(d.data);
    if (!snapshot.success) {
      const error = `Invalid ${d.type} snapshot: ${snapshot.error.message}`;
      console.error(`[push-delivery] delivery ${d.id}: ${error}`);
      return { kind: "poison", error };
    }
    const tokens = tokensByUser.get(d.userId) ?? [];
    if (
      disabled.has(`${d.userId}:${d.type}`) ||
      tokens.length === 0 ||
      definition.stillRelevant?.(snapshot.data, now) === false
    ) {
      return { kind: "skipped" };
    }
    const { title, body, url } = definition.render(snapshot.data);
    try {
      const results = await withTimeout(
        sender.send(tokens, {
          title,
          body,
          data: { url, type: d.type, notificationId: d.notificationId },
        }),
        sendTimeoutMs
      );
      tokens.forEach((token, i) => results[i] === "stale" && stale.add(token));
      // Some device got it, or none of them exists any more.
      if (results.includes("failed") && !results.includes("ok"))
        throw new Error("no device accepted the push");
      return { kind: "sent" };
    } catch (err) {
      console.error(`[push-delivery] failed to push delivery ${d.id}:`, err);
      return { kind: "retry", error: errorMessage(err) };
    }
  }

  // Marks only what this run still holds and nobody has withdrawn.
  const mark = (
    ids: string[],
    data: Prisma.DeliveryUpdateManyMutationInput
  ): Promise<number> =>
    ids.length === 0
      ? Promise.resolve(0)
      : prisma.delivery
          .updateMany({
            where: {
              id: { in: ids },
              claimedUntil: leaseUntil,
              status: "PENDING",
            },
            data: { ...data, claimedUntil: null },
          })
          .then((r) => r.count);

  // Each batch is marked as soon as it has gone out, so a crash resends at
  // most one batch.
  for (let i = 0; i < claimed.length; i += CONCURRENCY) {
    // Re-read the batch just before pushing it: one withdrawn since the claim
    // is not pushed.
    const slice = claimed.slice(i, i + CONCURRENCY);
    const live = new Set(
      (
        await prisma.delivery.findMany({
          where: {
            id: { in: slice.map((d) => d.id) },
            claimedUntil: leaseUntil,
            status: "PENDING",
          },
          select: { id: true },
        })
      ).map((d) => d.id)
    );
    const batch = slice.filter((d) => live.has(d.id));
    const outcomes = await Promise.all(
      batch.map(async (d) => ({ d, outcome: await deliver(d) }))
    );

    const idsOf = (kind: Outcome["kind"]) =>
      outcomes.filter((o) => o.outcome.kind === kind).map((o) => o.d.id);
    const failures = outcomes.flatMap(({ d, outcome: o }) => {
      if (o.kind !== "retry" && o.kind !== "poison") return [];
      const giveUp = o.kind === "poison" || d.attempts >= MAX_ATTEMPTS;
      if (giveUp && o.kind === "retry")
        console.error(
          `[push-delivery] giving up on delivery ${d.id} after ${d.attempts} attempts`
        );
      return [{ id: d.id, error: o.error, giveUp }];
    });

    const [sent, skipped, ...failed] = await Promise.all([
      mark(idsOf("sent"), { status: "SENT", sentAt: new Date() }),
      mark(idsOf("skipped"), { status: "SKIPPED" }),
      ...failures.map((f) =>
        mark(
          [f.id],
          f.giveUp
            ? { status: "FAILED", lastError: f.error }
            : { lastError: f.error }
        )
      ),
    ]);
    counts.sent += sent;
    counts.skipped += skipped;
    failures.forEach((f, j) => {
      counts[f.giveUp ? "failed" : "retry"] += failed[j] ?? 0;
    });
  }

  if (stale.size > 0) {
    await prisma.pushToken.deleteMany({ where: { token: { in: [...stale] } } });
  }

  for (const [outcome, count] of Object.entries(counts))
    if (count > 0) metric("notifications.push", count, { outcome });
  return counts;
}
