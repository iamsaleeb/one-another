"use client";

import { useSyncExternalStore } from "react";
import { browserTimeZone, dayInTimeZone } from "@/lib/datetime";

const never = () => () => {};

// The visitor's timezone, or UTC before hydration: the server can't know
// theirs, and both renders must agree.
export function useTimeZone(): string {
  return useSyncExternalStore(never, browserTimeZone, () => "UTC");
}

// Re-checked every minute, so a screen left open overnight moves on to the
// new day.
function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  return () => clearInterval(timer);
}

const today = () => dayInTimeZone(new Date(), browserTimeZone());

// Today (YYYY-MM-DD) on the visitor's calendar, or null before hydration.
export function useToday(): string | null {
  return useSyncExternalStore(everyMinute, today, () => null);
}
