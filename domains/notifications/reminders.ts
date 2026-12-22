import "server-only";

import type { Db } from "@/lib/db";
import { trigger, withdraw } from "./triggers";

// The hours before an Event that a reminder can go out, one trigger each.
// Who hears which is decided when it fires, from their preference.
export const REMINDER_OFFSETS = [1, 2, 4, 24] as const;

const HOUR = 60 * 60_000;

// Makes an Event's reminder triggers match it after any change to the Event:
// one per offset still to come while it is live, none otherwise. One that has
// fired goes out again only for a new start time, so cancelling, un-cancelling
// or renaming never repeats it.
export async function syncReminderTriggers(
  tx: Db,
  eventId: string,
  now: Date = new Date()
): Promise<void> {
  const event = await tx.event.findUnique({
    where: { id: eventId },
    select: { datetime: true, isDraft: true, cancelledAt: true },
  });
  const start =
    event && !event.isDraft && !event.cancelledAt ? event.datetime : null;

  const keyOf = (hours: number) => `${eventId}:${hours}`;
  const fired = await tx.notificationTrigger.findMany({
    where: {
      type: "EVENT_REMINDER",
      key: { in: REMINDER_OFFSETS.map(keyOf) },
      firedAt: { not: null },
    },
    select: { key: true, data: true },
  });
  const firedFor = new Map(
    fired.map((t) => [
      t.key,
      (t.data as { eventDatetime?: string }).eventDatetime,
    ])
  );

  const gone: string[] = [];
  for (const hours of REMINDER_OFFSETS) {
    const key = keyOf(hours);
    const fireAt = start && new Date(start.getTime() - hours * HOUR);
    if (!start || !fireAt || fireAt <= now) {
      gone.push(key);
      continue;
    }
    const eventDatetime = start.toISOString();
    if (firedFor.get(key) === eventDatetime) continue;

    await trigger(tx, {
      type: "EVENT_REMINDER",
      key,
      data: { eventId, hours, eventDatetime },
      fireAt,
    });
  }
  await withdraw(tx, { type: "EVENT_REMINDER", key: gone });
}
