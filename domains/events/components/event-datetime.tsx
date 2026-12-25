"use client";

import { cn } from "@/lib/utils";
import {
  dateTileParts,
  dayInTimeZone,
  formatEventRange,
  formatTimeRange,
} from "@/lib/datetime";
import { useTimeZone } from "@/hooks/use-visitor-time";

interface EventTimes {
  datetime: Date | null;
  endDatetime: Date | null;
}

/** When an Event is on, in the visitor's timezone (UTC until hydration). */
export function EventDatetime({ datetime, endDatetime }: EventTimes) {
  const timeZone = useTimeZone();
  return (
    <span>
      {datetime
        ? formatEventRange(datetime, endDatetime, timeZone)
        : "Date TBD"}
    </span>
  );
}

/** An Event's times, for beside its DateTile. Over several days, all of it. */
export function EventTime({ datetime, endDatetime }: EventTimes) {
  const timeZone = useTimeZone();
  if (!datetime) return <span>Date TBD</span>;
  const severalDays =
    endDatetime &&
    dayInTimeZone(datetime, timeZone) !== dayInTimeZone(endDatetime, timeZone);
  return (
    <span>
      {severalDays
        ? `Until ${formatEventRange(endDatetime, null, timeZone)}`
        : formatTimeRange(datetime, endDatetime, timeZone)}
    </span>
  );
}

/** The day an Event starts, as a calendar tile in its `tone-*` accent. */
export function DateTile({
  datetime,
  className,
}: {
  datetime: Date | null;
  className?: string;
}) {
  const timeZone = useTimeZone();
  const parts = datetime && dateTileParts(datetime, timeZone);
  return (
    <div
      data-slot="date-tile"
      className={cn(
        "bg-tone text-tone-foreground flex w-13 shrink-0 flex-col items-center justify-center self-start rounded-xl py-2 text-xs leading-none font-medium",
        className
      )}
    >
      {parts ? (
        <>
          <span>{parts.weekday}</span>{" "}
          <span className="py-1 text-xl leading-none font-bold">
            {parts.day}
          </span>{" "}
          <span>{parts.month}</span>
        </>
      ) : (
        <span className="py-3.5">TBD</span>
      )}
    </div>
  );
}
