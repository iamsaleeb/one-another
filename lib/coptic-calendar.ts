import type { DayOfWeek } from "@prisma/client";

// The days of the Coptic Orthodox year. Every day here is a calendar day,
// YYYY-MM-DD, with no time or zone: two of them compare as text. Worked out
// with arithmetic rather than Intl's Coptic calendar, so every device agrees.

// Both days included.
export interface DayRange {
  from: string;
  to: string;
}

// How long before a period or a service the app starts to show it, or lets it
// be chosen: 4 weeks.
export const LEAD_DAYS = 28;

const DAY_MS = 86_400_000;

const toNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / DAY_MS;
const toDay = (days: number) =>
  new Date(days * DAY_MS).toISOString().slice(0, 10);
const yearOf = (day: string) => Number(day.slice(0, 4));

export function addDays(day: string, n: number): string {
  return toDay(toNumber(day) + n);
}

// Every day from one to the other, both included.
export function daysBetween(from: string, to: string): string[] {
  const start = toNumber(from);
  const length = Math.max(0, toNumber(to) - start + 1);
  return Array.from({ length }, (_, i) => toDay(start + i));
}

export function isInRange({ from, to }: DayRange, day: string): boolean {
  return day >= from && day <= to;
}

const WEEKDAYS: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function weekdayOf(day: string): DayOfWeek {
  const weekday = WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];
  if (!weekday) throw new Error(`Not a day: "${day}"`);
  return weekday;
}

// Easter Sunday: the Julian calendar's, plus the 13 days between it and ours,
// which is right until 2099.
export function easter(year: number): string {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const n = d + e + 114;
  const julian = Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
  return toDay(julian / DAY_MS + 13);
}

// Days from Easter.
const FROM_EASTER = {
  JONAHS_FAST: -69,
  GREAT_LENT: -55,
  LAST_FRIDAY_OF_LENT: -9,
  LAZARUS_SATURDAY: -8,
  PALM_SUNDAY: -7,
  COVENANT_THURSDAY: -3,
  GOOD_FRIDAY: -2,
  EASTER: 0,
  THOMAS_SUNDAY: 7,
  ASCENSION: 39,
  PENTECOST: 49,
} as const;

// [month, day] of the Coptic year, whose first month is Thout.
const COPTIC_DATES = {
  NAYROUZ: [1, 1],
  KIAHK: [4, 1], // the first day of the month
  CIRCUMCISION: [5, 6],
  EPIPHANY: [5, 11],
  WEDDING_AT_CANA: [5, 13],
  ENTRANCE_INTO_THE_TEMPLE: [6, 8],
  ANNUNCIATION: [7, 29],
  ENTRANCE_INTO_EGYPT: [9, 24],
  APOSTLES: [11, 5],
  TRANSFIGURATION: [12, 13],
  ST_MARY: [12, 16],
} as const;

export type EasterDay = keyof typeof FROM_EASTER;
export type FixedDay = keyof typeof COPTIC_DATES | "NATIVITY";
export type CalendarDay = EasterDay | FixedDay;

// The day before 1 Thout of the first Coptic year, counted from 1 Jan 1970.
const COPTIC_EPOCH = 103_604 - 719_163;

function copticToDay(year: number, month: number, day: number): string {
  return toDay(
    COPTIC_EPOCH +
      365 * (year - 1) +
      Math.floor(year / 4) +
      30 * (month - 1) +
      day
  );
}

function isEasterDay(name: CalendarDay): name is EasterDay {
  return name in FROM_EASTER;
}

// The day a feast falls on in a year of our calendar.
export function dayIn(name: CalendarDay, year: number): string {
  if (isEasterDay(name)) return addDays(easter(year), FROM_EASTER[name]);
  // Kept on 7 January, though 29 Kiahk is the 8th in years such as 2028.
  if (name === "NATIVITY") return `${year}-01-07`;
  const [month, day] = COPTIC_DATES[name];
  // Each Coptic year starts in September, so ours takes in parts of two.
  const earlier = copticToDay(year - 284, month, day);
  return yearOf(earlier) === year
    ? earlier
    : copticToDay(year - 283, month, day);
}

// The next time a feast comes, today included.
export function nextDay(name: CalendarDay, today: string): string {
  const year = yearOf(today);
  const thisYear = dayIn(name, year);
  return thisYear >= today ? thisYear : dayIn(name, year + 1);
}

// The period `day` is in, or else the next one to come.
export function christmas(day: string): DayRange {
  const to = nextDay("NATIVITY", day);
  return { from: dayIn("KIAHK", yearOf(to) - 1), to };
}

export function passionWeek(day: string): DayRange {
  const to = nextDay("EASTER", day);
  return { from: dayIn("LAZARUS_SATURDAY", yearOf(to)), to };
}

// en-US throughout: other locales write some months longer on some devices.
function shortParts(day: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${day}T00:00:00Z`));
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return { weekday: get("weekday"), date: `${get("day")} ${get("month")}` };
}

// "Sat 2 Jan"
export function formatDay(day: string): string {
  const { weekday, date } = shortParts(day);
  return `${weekday} ${date}`;
}

// "10 Dec – 7 Jan"
export function rangeLabel({ from, to }: DayRange): string {
  return `${shortParts(from).date} – ${shortParts(to).date}`;
}
