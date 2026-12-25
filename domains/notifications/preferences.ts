import "server-only";

import type { NotificationType } from "@prisma/client";
import type { Db } from "@/lib/db";
import { definitionOf } from "./registry";

export { DEFAULT_HOURS_BEFORE_EVENT, hoursFrom } from "./reminder-hours";

// Which of these pairs get no push, as `${userId}:${type}`. A user with no
// preference row gets the type's default.
export async function pushDisabled(
  db: Db,
  pairs: Array<{ userId: string; type: NotificationType }>
): Promise<Set<string>> {
  if (pairs.length === 0) return new Set();
  const rows = await db.notificationPreference.findMany({
    where: {
      userId: { in: pairs.map((p) => p.userId) },
      type: { in: pairs.map((p) => p.type) },
    },
    select: { userId: true, type: true, enabled: true },
  });
  const chosen = new Map(rows.map((r) => [`${r.userId}:${r.type}`, r.enabled]));
  return new Set(
    pairs
      .filter(
        (p) =>
          !(
            chosen.get(`${p.userId}:${p.type}`) ??
            definitionOf(p.type).pushDefault
          )
      )
      .map((p) => `${p.userId}:${p.type}`)
  );
}
