// Things about pushes the user has put off on this phone, and until when.
// Storage can be missing or blocked; then nothing stays put off, and they may
// show again sooner.

export type SnoozeKey = "push-drawer" | "push-card";

const DAY_MS = 24 * 60 * 60 * 1000;
const storageKey = (key: SnoozeKey) => `snoozed:${key}`;

export function snooze(key: SnoozeKey, days: number): void {
  const until = new Date(Date.now() + days * DAY_MS).toISOString();
  try {
    localStorage.setItem(storageKey(key), until);
  } catch {
    // Not stored: it may show again sooner.
  }
}

export function isSnoozed(key: SnoozeKey, now = new Date()): boolean {
  try {
    const until = localStorage.getItem(storageKey(key));
    // False for an unreadable date, which compares as NaN.
    return until !== null && Date.parse(until) > now.getTime();
  } catch {
    return false;
  }
}
