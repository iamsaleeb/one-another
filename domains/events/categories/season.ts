import { addDays, isInRange, type DayRange } from "@/lib/coptic-calendar";
import { dayInTimeZone, isValidTimeZone } from "@/lib/datetime";

// A Season (see GLOSSARY.md): a period of the Coptic year, such as Passion
// Week. Its dates move, so it is asked with a day (YYYY-MM-DD), and gives the
// period that day is in, or else the next one. See docs/adr/0007.
export type Season = (day: string) => DayRange;

// How long before its Season a Category may be chosen, so Events can be set up
// in time for it.
export const LEAD_DAYS = 28;

// The day `now` falls on, on the calendar of `timeZone` (UTC when none is
// given, or one this runtime doesn't know): the day a Season is judged on.
export function todayIn(now: Date, timeZone?: string | null): string {
  return dayInTimeZone(
    now,
    timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC"
  );
}

export function isInSeason(season: Season, today: string): boolean {
  return isInRange(season(today), today);
}

// When a Category with this Season may be chosen: from a little before it
// starts until it ends.
export function choosingWindow(season: Season, today: string): DayRange {
  const { from, to } = season(today);
  return { from: addDays(from, -LEAD_DAYS), to };
}

// "10 Dec – 7 Jan"
export function rangeLabel({ from, to }: DayRange): string {
  const label = (day: string) =>
    new Date(`${day}T00:00:00Z`).toLocaleDateString("en-AU", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    });
  return `${label(from)} – ${label(to)}`;
}
