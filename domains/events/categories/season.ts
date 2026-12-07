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

// Whether `now` falls in the Season, on the calendar of `timeZone` (UTC when
// none is given, or one this runtime doesn't know).
export function isInSeason(
  season: Season,
  now: Date,
  timeZone?: string | null
): boolean {
  const zone = timeZone && isValidTimeZone(timeZone) ? timeZone : "UTC";
  const today = dayInTimeZone(now, zone).slice(5); // MM-DD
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
