import { dayInTimeZone, isValidTimeZone } from "@/lib/datetime";

// A Season (see GLOSSARY.md): the part of every year a Category may be
// chosen in, from one month-day to another, both included. It may run over
// the new year (e.g. 12-01 to 01-06). A Season ending 02-28 does not take in
// a leap day; end it 02-29 to.
export type MonthDay = `${number}${number}-${number}${number}`;

export interface Season {
  from: MonthDay;
  to: MonthDay;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function isMonthDay(value: string): value is MonthDay {
  const match = /^(\d\d)-(\d\d)$/.exec(value);
  if (!match) return false;
  const [month, day] = [Number(match[1]), Number(match[2])];
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}

// The month-day `now` falls on, on the calendar of `timeZone` (UTC when none
// is given, or one this runtime doesn't know): the day a Season is judged on.
export function monthDayIn(now: Date, timeZone?: string | null): MonthDay {
  const zone = timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";
  return dayInTimeZone(now, zone).slice(5) as MonthDay; // MM-DD
}

// Whether the day `today` falls in the Season.
export function isInSeason(season: Season, today: MonthDay): boolean {
  const { from, to } = season;
  return from <= to
    ? today >= from && today <= to
    : today >= from || today <= to;
}

// "1 Dec – 26 Dec"
export function seasonLabel({ from, to }: Season): string {
  const label = (md: MonthDay) => {
    const [month, day] = md.split("-").map(Number);
    return `${day} ${MONTHS[month - 1]}`;
  };
  return `${label(from)} – ${label(to)}`;
}
