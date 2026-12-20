"use client";

import { useSyncExternalStore } from "react";
import { browserTimeZone, dayInTimeZone } from "@/lib/datetime";

// Re-checked every minute, and when a backgrounded app is opened again, so a
// screen left open overnight moves on to the new day.
function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 60_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const today = () => dayInTimeZone(new Date(), browserTimeZone());

// Today (YYYY-MM-DD) on the visitor's calendar, or null before hydration: the
// server can't know the visitor's day, and both renders must agree.
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, today, () => null);
}
