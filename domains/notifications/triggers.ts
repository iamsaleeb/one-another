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
// - withdrawn or moved: queued again for its new fireAt;
// - otherwise its queue message still stands, so enqueued_at is kept (autosave
//   calls this constantly with an unchanged fireAt).
export async function trigger<T extends NotificationType>(
  tx: Db,
  input: { type: T; key: string; data: DataOf<T>; fireAt?: Date }
): Promise<void> {
  const parsed = definitionOf(input.type).data.safeParse(input.data);
  if (!parsed.success)
    throw new Error(
      `Invalid ${input.type} trigger data: ${parsed.error.message}`
    );
  // Bound, not now(): the column has no time zone, and now() would be read
  // in the session's, where Prisma writes UTC.
  const now = new Date();
  const fireAt = input.fireAt ?? now;

  await tx.$executeRaw`
    INSERT INTO notification_triggers AS t
      (id, type, key, data, fire_at, updated_at)
    VALUES (${randomUUID()}, ${input.type}::notification_type, ${input.key},
      ${JSON.stringify(parsed.data)}::jsonb, ${fireAt}, ${now})
    ON CONFLICT (type, key) DO UPDATE SET
      data = EXCLUDED.data,
      fire_at = EXCLUDED.fire_at,
      generation = CASE WHEN t.fired_at IS NULL
        THEN t.generation ELSE t.generation + 1 END,
      enqueued_at = CASE
        WHEN t.fired_at IS NULL AND t.withdrawn_at IS NULL
          AND t.fire_at = EXCLUDED.fire_at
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
