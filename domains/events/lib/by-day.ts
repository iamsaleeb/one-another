import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { dayInTimeZone } from "@/lib/datetime";

interface Timed {
  datetime: Date | null;
  endDatetime: Date | null;
}

export interface EventDay<T> {
  // YYYY-MM-DD, or null for drafts with no date yet.
  day: string | null;
  events: T[];
}

// The day a list shows an Event under: the one it starts on, or today if it
// started earlier and ends today or later, so a camp is under Today to its end.
function listedDay(
  { datetime, endDatetime }: Timed,
  timeZone: string,
  today: string | null
): string | null {
  if (!datetime) return null;
  const start = dayInTimeZone(datetime, timeZone);
  if (!today || !endDatetime || start >= today) return start;
  return dayInTimeZone(endDatetime, timeZone) >= today ? today : start;
}

// Splits Events into the days they fall on in `timeZone`, earliest first and
// undated drafts last. The Events in each day keep the order given.
export function groupByDay<T extends Timed>(
  events: T[],
  timeZone: string,
  today: string | null
): Array<EventDay<T>> {
  const days = new Map<string | null, T[]>();
  for (const event of events) {
    const day = listedDay(event, timeZone, today);
    const group = days.get(day);
    if (group) group.push(event);
    else days.set(day, [event]);
  }
  return (
    [...days]
      .map(([day, events]) => ({ day, events }))
      // YYYY-MM-DD sorts as text, and "~" sorts after every digit.
      .sort((a, b) => ((a.day ?? "~") < (b.day ?? "~") ? -1 : 1))
  );
}

// "Today" or "Tomorrow" with the date beside it, or the date alone, such as
// "Wed 23 December".
export function dayHeading(
  day: string | null,
  today: string | null
): { title: string; date?: string } {
  if (!day) return { title: "Date TBD" };
  const date = format(parseISO(day), "EEE d MMMM");
  const away = today
    ? differenceInCalendarDays(parseISO(day), parseISO(today))
    : null;
  if (away === 0) return { title: "Today", date };
  if (away === 1) return { title: "Tomorrow", date };
  return { title: date };
}
