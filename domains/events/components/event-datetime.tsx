"use client";

import { formatEventDatetime } from "@/lib/datetime";
import { useTimeZone } from "@/hooks/use-visitor-time";

/** Renders a datetime in the visitor's timezone (UTC until hydration). */
export function EventDatetime({ datetime }: { datetime: Date | null }) {
  const timeZone = useTimeZone();
  return (
    <span>
      {datetime ? formatEventDatetime(datetime, timeZone) : "Date TBD"}
    </span>
  );
}
