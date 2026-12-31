import "server-only";
import { randomUUID } from "crypto";
import type { NotificationType } from "@prisma/client";
import type { Db } from "@/lib/db";
import { requestDispatch } from "./dispatch";
import { type DataOf, definitionOf } from "./registry";

// What lifecycle code calls, inside its own transaction. Who hears, what they
// read and how it reaches them are decided later, at fan-out.

// Records that something happened or is due. One statement, so concurrent
// calls for the same occurrence settle on one row. Every SET reads the row as
// it was:
// - fired: revived as the next generation, so it fans out again;
// - pending (neither fired nor withdrawn): the type's batch mode says whether
//   its data and fireAt are kept;
// - withdrawn or moved: queued again for its new fireAt;
// - otherwise its queue message still stands, so enqueued_at is kept (autosave
//   calls this constantly with an unchanged fireAt).
// actorId is whoever's action this is, so that they don't hear about it.
export async function trigger<T extends NotificationType>(
  tx: Db,
  input: {
    type: T;
    key: string;
    data: DataOf<T>;
    fireAt?: Date;
    actorId?: string | null;
  }
): Promise<void> {
  const definition = definitionOf(input.type);
  const parsed = definition.data.safeParse(input.data);
  if (!parsed.success)
    throw new Error(
      `Invalid ${input.type} trigger data: ${parsed.error.message}`
    );
  // Bound, not now(): the column has no time zone, and now() would be read
  // in the session's, where Prisma writes UTC.
  const now = new Date();
  const fireAt = input.fireAt ?? now;
  const batch = definition.batch ?? "replace";
  const actorId = input.actorId ?? null;

  await tx.$executeRaw`
    INSERT INTO notification_triggers AS t
      (id, type, key, data, fire_at, actor_id, updated_at)
    VALUES (${randomUUID()}, ${input.type}::notification_type, ${input.key},
      ${JSON.stringify(parsed.data)}::jsonb, ${fireAt}, ${actorId}, ${now})
    ON CONFLICT (type, key) DO UPDATE SET
      data = CASE
        WHEN t.fired_at IS NULL AND t.withdrawn_at IS NULL
          AND ${batch}::text IN ('debounce', 'window')
        THEN t.data ELSE EXCLUDED.data END,
      fire_at = CASE
        WHEN t.fired_at IS NULL AND t.withdrawn_at IS NULL
          AND ${batch}::text = 'window'
        THEN t.fire_at ELSE EXCLUDED.fire_at END,
      actor_id = EXCLUDED.actor_id,
      generation = CASE WHEN t.fired_at IS NULL
        THEN t.generation ELSE t.generation + 1 END,
      enqueued_at = CASE
        WHEN t.fired_at IS NULL AND t.withdrawn_at IS NULL
          AND (t.fire_at = EXCLUDED.fire_at OR ${batch}::text = 'window')
        THEN t.enqueued_at END,
      fired_at = NULL,
      withdrawn_at = NULL,
      updated_at = ${now}`;

  requestDispatch();
}

// Withdraws one occurrence, or several keys at once. One that has fired keeps
// its inbox items, but its pushes not yet sent are stopped. The triggers are
// updated first: that waits for a fan-out holding them, so the push update
// below sees every notification it wrote.
export async function withdraw(
  tx: Db,
  input: { type: NotificationType; key: string | string[] }
): Promise<void> {
  const keys = Array.isArray(input.key) ? input.key : [input.key];
  if (keys.length === 0) return;

  await tx.notificationTrigger.updateMany({
    where: { type: input.type, key: { in: keys }, withdrawnAt: null },
    data: { withdrawnAt: new Date() },
  });

  await tx.$executeRaw`
    UPDATE notification_deliveries d
    SET status = 'WITHDRAWN'
    FROM notifications n
    JOIN notification_triggers t ON t.id = n.trigger_id
    WHERE d.notification_id = n.id
      AND n.generation = t.generation
      AND t.type = ${input.type}::notification_type
      AND t.key = ANY(${keys})
      AND t.fired_at IS NOT NULL
      AND d.channel = 'PUSH'
      AND d.status = 'PENDING'`;
}

// Whether a notice has gone out and still stands. Locked, so a fan-out under
// way is waited for. The lock must not filter on fired_at: until that fan-out
// commits, the row still reads as unfired, so it would be skipped without
// waiting.
export async function wasSent(
  tx: Db,
  input: { type: NotificationType; key: string }
): Promise<boolean> {
  const [notice] = await tx.$queryRaw<
    Array<{ firedAt: Date | null; withdrawnAt: Date | null }>
  >`
    SELECT fired_at AS "firedAt", withdrawn_at AS "withdrawnAt"
    FROM notification_triggers
    WHERE type = ${input.type}::notification_type AND key = ${input.key}
    FOR UPDATE`;
  return !!notice?.firedAt && !notice.withdrawnAt;
}
