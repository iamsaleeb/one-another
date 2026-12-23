import "server-only";
import { metric } from "@vercel/functions";
import { revalidateTag } from "next/cache";
import type { NotificationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { definitionOf } from "./registry";
import { getTransport, type Transport, type TriggerMessage } from "./transport";

// What the notification-triggers consumer runs: one due trigger becomes an
// inbox item and a PENDING delivery per channel for each recipient. Messages
// are at-least-once and may be stale, so the trigger is locked and checked
// before anything is written, and firing it in the same transaction makes a
// repeat a no-op.
const TX_TIMEOUT_MS = 30_000;
// Queue delays are whole seconds and may run a little early; one later than
// this goes back to dispatch for a fresh delay.
const EARLY_MS = 60_000;
const PUSH_BATCH = 100;

interface Locked {
  id: string;
  type: NotificationType;
  key: string;
  data: unknown;
  fireAt: Date;
  firedAt: Date | null;
  withdrawnAt: Date | null;
  generation: number;
  actorId: string | null;
}

// A trigger this run fired, and what it wrote (nothing, if nobody hears).
interface FannedOut {
  type: NotificationType;
  fireAt: Date;
  userIds: string[];
  pushIds: string[];
}

// Handed back to dispatch: the message came too early.
const REQUEUED = "requeued";

export async function fanOut(
  m: TriggerMessage,
  transport: Transport = getTransport(),
  now = new Date()
): Promise<{ notified: number; requeued?: true }> {
  const done = await prisma.$transaction(
    async (tx): Promise<FannedOut | typeof REQUEUED | null> => {
      // Locked, then checked: withdraw() updates this row first, so it either
      // lands before (and this sees withdrawnAt) or waits for the commit (and
      // then withdraws the deliveries written here).
      const [t] = await tx.$queryRaw<Locked[]>`
        SELECT id, type::text AS type, key, data, fire_at AS "fireAt",
          fired_at AS "firedAt", withdrawn_at AS "withdrawnAt", generation,
          actor_id AS "actorId"
        FROM notification_triggers
        WHERE id = ${m.triggerId}
        FOR UPDATE`;
      // Stale: the trigger's current message, if any, is on its way.
      if (
        !t ||
        t.firedAt ||
        t.withdrawnAt ||
        t.generation !== m.generation ||
        t.fireAt.toISOString() !== m.fireAt
      )
        return null;

      if (t.fireAt.getTime() > now.getTime() + EARLY_MS) {
        await tx.notificationTrigger.update({
          where: { id: t.id },
          data: { enqueuedAt: null },
        });
        return REQUEUED;
      }

      const fire = async (
        written: Pick<FannedOut, "userIds" | "pushIds"> = {
          userIds: [],
          pushIds: [],
        }
      ): Promise<FannedOut> => {
        await tx.notificationTrigger.update({
          where: { id: t.id },
          data: { firedAt: now },
        });
        return { type: t.type, fireAt: t.fireAt, ...written };
      };

      const definition = definitionOf(t.type);
      const data = definition.data.safeParse(t.data);
      if (!data.success) {
        // Poison: a retry would fail the same way.
        console.error(
          `[fan-out] Invalid ${t.type} trigger ${t.id} data: ${data.error.message}`
        );
        return fire();
      }

      const snapshot = await definition.snapshotFor(tx, data.data);
      const recipients = await definition.recipients(tx, {
        key: t.key,
        data: data.data,
        fireAt: t.fireAt,
      });
      // Whoever caused it doesn't hear about it.
      const named = [...new Set(recipients)].filter((id) => id !== t.actorId);
      if (snapshot === null || named.length === 0) return fire();

      // A trigger can name someone who has since deleted their account, and
      // writing to them would fail every retry.
      const existing = await tx.user.findMany({
        where: { id: { in: named } },
        select: { id: true },
      });
      const userIds = existing.map((u) => u.id);
      if (userIds.length === 0) return fire();

      const notifications = await tx.notification.createManyAndReturn({
        data: userIds.map((userId) => ({
          userId,
          triggerId: t.id,
          generation: t.generation,
          type: t.type,
          data: snapshot as Prisma.InputJsonValue,
        })),
        skipDuplicates: true,
        select: { id: true, userId: true },
      });
      const deliveries = await tx.delivery.createManyAndReturn({
        data: notifications.flatMap((n) =>
          definition.channels.map((channel) => ({
            notificationId: n.id,
            channel,
          }))
        ),
        select: { id: true, channel: true },
      });

      return fire({
        userIds: notifications.map((n) => n.userId),
        pushIds: deliveries
          .filter((d) => d.channel === "PUSH")
          .map((d) => d.id),
      });
    },
    { timeout: TX_TIMEOUT_MS }
  );
  if (!done) return { notified: 0 };
  // The caller dispatches again, so it is not left for the sweeper.
  if (done === REQUEUED) return { notified: 0, requeued: true };

  // Attributes stay low-cardinality (the type), so the metric aggregates.
  const attrs = { type: done.type };
  metric("notifications.fanned_out", done.userIds.length, attrs);
  metric(
    "notifications.fan_out_lag_ms",
    now.getTime() - done.fireAt.getTime(),
    attrs
  );

  // Committed, so a failed send is not retried through the queue (the trigger
  // has fired): its deliveries stay PENDING for the sweeper to re-send.
  const batches: string[][] = [];
  for (let i = 0; i < done.pushIds.length; i += PUSH_BATCH)
    batches.push(done.pushIds.slice(i, i + PUSH_BATCH));
  const results = await Promise.allSettled(
    batches.map((deliveryIds) => transport.sendPush({ deliveryIds }))
  );
  for (const r of results) {
    if (r.status === "rejected")
      console.error(
        `[fan-out] Failed to send push batch for trigger ${m.triggerId}:`,
        r.reason
      );
  }

  for (const userId of done.userIds)
    revalidateTag(`user-notifications-${userId}`, { expire: 0 });

  return { notified: done.userIds.length };
}
