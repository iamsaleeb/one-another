import "server-only";

import type { Db } from "@/lib/db";
import { isPubliclyVisible } from "@/domains/events/lib/visibility";
import { trigger, withdraw } from "./triggers";

// The hours before an Event that a reminder can go out, one trigger each.
// Who hears which is decided when it fires, from their preference.
export const REMINDER_OFFSETS = [1, 2, 4, 24] as const;

const HOUR = 60 * 60_000;

// Every reminder trigger an Event can have.
export const reminderKeys = (eventId: string) =>
  REMINDER_OFFSETS.map((hours) => `${eventId}:${hours}`);

// Makes an Event's reminder triggers match it after any change to the Event:
// one per offset still to come while it is live, none otherwise. One that has
// fired goes out again only for a new start time, so cancelling, un-cancelling
// or renaming never repeats it. One whose time has come for an unchanged start
// is due or on its way, so a save leaves it, and its pushes, alone.
export async function syncReminderTriggers(
  tx: Db,
  eventId: string,
  now: Date = new Date()
): Promise<void> {
  const event = await tx.event.findUnique({
    where: { id: eventId },
    select: {
      datetime: true,
      isDraft: true,
      cancelledAt: true,
      removedAt: true,
      series: { select: { removedAt: true } },
    },
  });
  const start =
    event && isPubliclyVisible(event) && !event.cancelledAt
      ? event.datetime
      : null;

  const keyOf = (hours: number) => `${eventId}:${hours}`;
  const keys = reminderKeys(eventId);
  if (!start) {
    await withdraw(tx, { type: "EVENT_REMINDER", key: keys });
    return;
  }

  const rows = await tx.notificationTrigger.findMany({
    where: { type: "EVENT_REMINDER", key: { in: keys } },
    select: { key: true, data: true, firedAt: true, withdrawnAt: true },
  });
  const existing = new Map(rows.map((t) => [t.key, t]));

  const eventDatetime = start.toISOString();
  const gone: string[] = [];
  for (const hours of REMINDER_OFFSETS) {
    const key = keyOf(hours);
    const fireAt = new Date(start.getTime() - hours * HOUR);
    const ahead = fireAt > now;
    const row = existing.get(key);
    const startChanged =
      !!row &&
      (row.data as { eventDatetime?: string }).eventDatetime !== eventDatetime;

    // Left alone: one already sent for this start, or one due for it now.
    if (row && !startChanged && (row.firedAt || (!ahead && !row.withdrawnAt)))
      continue;

    if (ahead)
      await trigger(tx, {
        type: "EVENT_REMINDER",
        key,
        data: { eventId, hours, eventDatetime },
        fireAt,
      });
    else if (row) gone.push(key);
  }
  await withdraw(tx, { type: "EVENT_REMINDER", key: gone });
}
