import type { DayOfWeek, PassionWeekDay } from "@prisma/client";
import {
  addDays,
  formatDay,
  isInRange,
  LEAD_DAYS,
  passionWeek,
  rangeLabel,
  weekdayOf,
  type DayRange,
} from "@/lib/coptic-calendar";
import { dayInTimeZone } from "@/lib/datetime";
import {
  detailLabel,
  feastDates,
  PASSION_WEEK_DAYS,
  serviceLabel,
} from "./names";

// What a Church's page shows of its services on a given day. Pure: rows and
// the Church's own day and time in, what to draw out.

export interface ServiceFields {
  id: string;
  name: string;
  // Only where a service can be OTHER.
  customName?: string;
  language: string;
  note: string;
  startTime: string; // HH:MM
  // At or before the start, it is on the next day.
  endTime: string | null;
}

export interface WeeklyRow extends ServiceFields {
  day: DayOfWeek;
  cancellations: Array<{ date: string }>;
}

// Its name gives its dates, each year.
export interface FeastRow extends ServiceFields {
  cancellations: Array<{ date: string }>;
}

export interface PassionWeekRow extends ServiceFields {
  day: PassionWeekDay;
}

export interface DatedRow extends ServiceFields {
  date: string;
}

// All that a Church has saved.
export interface ChurchServices {
  weekly: WeeklyRow[];
  feasts: FeastRow[];
  passionWeek: PassionWeekRow[];
  dated: DatedRow[];
}

export interface ServiceLine {
  id: string;
  // "Kids · English", or empty.
  detail: string;
  time: string;
  // The dates soon that it is not held on: "Sun 3 Jan".
  notOn: string[];
}

// One service, with a line for each time it is held that day.
export interface ServiceGroup {
  key: string;
  label: string;
  // Its date, where the list isn't already by day.
  when?: string;
  lines: ServiceLine[];
}

export interface ServiceDayView {
  key: string;
  label: string;
  groups: ServiceGroup[];
}

export interface ScheduleView {
  comingUp: ServiceGroup[];
  weekly: ServiceDayView[];
  // Weekly services aren't held in Passion Week.
  pause: { state: "none" | "upcoming" | "now"; label: string };
  // Null while its tab isn't shown.
  passionWeek: ServiceDayView[] | null;
}

// The day (YYYY-MM-DD) and time (HH:MM) at the Church.
export interface ChurchNow {
  day: string;
  time: string;
}

export function churchNow(now: Date, timeZone: string): ChurchNow {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return { day: dayInTimeZone(now, timeZone), time };
}

// "8:00 – 11:00 am", as formatTimeRange writes an Event's.
export function formatServiceTime(start: string, end: string | null): string {
  const read = (time: string) => {
    const [hour, minute] = time.split(":");
    const h = Number(hour);
    return { clock: `${h % 12 || 12}:${minute}`, period: h < 12 ? "am" : "pm" };
  };
  const from = read(start);
  if (!end) return `${from.clock} ${from.period}`;
  const to = read(end);
  const sameHalf = from.period === to.period;
  return `${from.clock}${sameHalf ? "" : ` ${from.period}`} – ${to.clock} ${to.period}`;
}

// Only a start and an end are saved, so an end at or before the start is on the
// next day.
export function endsNextDay(start: string, end: string): boolean {
  return end <= start;
}

const LONGEST_OVERNIGHT = 12 * 60;

// Whether a service could be held from one time to the other. Past midnight,
// longer than 12 hours is a mistake, such as 8 am to 7 am.
export function canRun(start: string, end: string): boolean {
  if (!endsNextDay(start, end)) return true;
  const minutes = (time: string) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return minutes(end) + 24 * 60 - minutes(start) <= LONGEST_OVERNIGHT;
}

export function isOver(
  service: Pick<DatedRow, "date" | "startTime" | "endTime">,
  now: ChurchNow
): boolean {
  const { date, startTime, endTime } = service;
  if (!endTime) return now.day > date;
  const endsOn = endsNextDay(startTime, endTime) ? addDays(date, 1) : date;
  return `${now.day} ${now.time}` >= `${endsOn} ${endTime}`;
}

const WEEK: ReadonlyArray<[DayOfWeek, string]> = [
  ["SUNDAY", "Sunday"],
  ["MONDAY", "Monday"],
  ["TUESDAY", "Tuesday"],
  ["WEDNESDAY", "Wednesday"],
  ["THURSDAY", "Thursday"],
  ["FRIDAY", "Friday"],
  ["SATURDAY", "Saturday"],
];

export const DAY_LABELS = Object.fromEntries(WEEK) as Record<DayOfWeek, string>;

// Services of one day under their names, in the order they start.
function group<T extends ServiceFields>(
  services: T[],
  notOn: (service: T) => string[] = () => []
): ServiceGroup[] {
  const lines = services
    .map((service) => ({ service, detail: detailLabel(service) }))
    .sort(
      (a, b) =>
        a.service.startTime.localeCompare(b.service.startTime) ||
        a.detail.localeCompare(b.detail)
    );
  const groups = new Map<string, ServiceGroup>();
  for (const { service, detail } of lines) {
    const key = `${service.name}:${service.customName ?? ""}`;
    const existing = groups.get(key) ?? {
      key,
      label: serviceLabel(service),
      lines: [],
    };
    existing.lines.push({
      id: service.id,
      detail,
      time: formatServiceTime(service.startTime, service.endTime),
      notOn: notOn(service),
    });
    groups.set(key, existing);
  }
  return [...groups.values()];
}

// The dates a feast is next held on, those cancelled included. It moves on to
// next year only once this year's is over, which can be past midnight.
export function nextFeastDates(
  feast: Pick<FeastRow, "name" | "startTime" | "endTime">,
  now: ChurchNow
): string[] {
  const next = [-1, 0, 1]
    .map((days) =>
      feastDates(feast.name, addDays(now.day, days)).filter(
        (date) => !isOver({ ...feast, date }, now)
      )
    )
    .find((dates) => dates.length > 0);
  return next ?? [];
}

export function isCancelled(
  { cancellations }: Pick<FeastRow, "cancellations">,
  date: string
): boolean {
  return cancellations.some((c) => c.date === date);
}

// A feast on each of these dates that it isn't cancelled for.
const onDates = (feast: FeastRow, dates: string[]): DatedRow[] =>
  dates
    .filter((date) => !isCancelled(feast, date))
    .map((date) => ({ ...feast, date }));

// The dates that have services, in order, each with its own.
function byDate(services: DatedRow[]): Array<[string, DatedRow[]]> {
  const dates = [...new Set(services.map((s) => s.date))].sort();
  return dates.map((date) => [date, services.filter((s) => s.date === date)]);
}

// "Good Friday · Fri 30 Apr", or "Mon 26 Apr".
export function passionDayLabel(
  { label }: { label?: string },
  date: string
): string {
  return label ? `${label} · ${formatDay(date)}` : formatDay(date);
}

// Each day of a Passion Week that has services, the feasts and dated services
// that fall in it included.
function passionWeekDays(
  { feasts, passionWeek, dated }: ChurchServices,
  week: DayRange
): ServiceDayView[] {
  const others = [
    ...dated,
    ...feasts.flatMap((f) => onDates(f, feastDates(f.name, week.from))),
  ];
  return PASSION_WEEK_DAYS.map((day, i) => {
    const date = addDays(week.from, i);
    return {
      key: day.day,
      label: passionDayLabel(day, date),
      groups: group([
        ...passionWeek.filter((s) => s.day === day.day),
        ...others.filter((s) => s.date === date),
      ]),
    };
  }).filter(({ groups }) => groups.length > 0);
}

// From when a date's services show.
export function showsFrom(date: string): string {
  return addDays(date, -LEAD_DAYS);
}

export function scheduleView(
  services: ChurchServices,
  now: ChurchNow
): ScheduleView {
  const { weekly, feasts, dated } = services;
  const today = now.day;
  const week = passionWeek(today);
  const inWeek = passionWeekDays(services, week);
  const hasTab = today >= showsFrom(week.from) && inWeek.length > 0;
  const soon = [
    ...dated.filter((s) => !isOver(s, now)),
    ...feasts.flatMap((f) => onDates(f, nextFeastDates(f, now))),
  ].filter((s) => !isInRange(week, s.date) && today >= showsFrom(s.date));

  // Its next cancelled dates, near enough to matter.
  const notOn = ({ cancellations }: WeeklyRow) =>
    cancellations
      .map((c) => c.date)
      .filter((date) => date >= today && today >= showsFrom(date))
      .sort()
      .map(formatDay);

  const state = isInRange(week, today) ? "now" : hasTab ? "upcoming" : "none";

  return {
    comingUp: byDate(soon).flatMap(([date, services]) =>
      group(services).map((g) => ({
        ...g,
        key: `${date}:${g.key}`,
        when: formatDay(date),
      }))
    ),
    weekly: WEEK.map(([day, label]) => ({
      key: day,
      label,
      groups: group(
        weekly.filter((s) => s.day === day),
        notOn
      ),
    })).filter(({ groups }) => groups.length > 0),
    pause: { state, label: rangeLabel(week) },
    passionWeek: hasTab ? inWeek : null,
  };
}

const CANCELLABLE_DATES = 8;

// The next dates a weekly service is due on, for an admin to cancel one. None
// in Passion Week, when it isn't held anyway.
export function cancellableDates(day: DayOfWeek, today: string): string[] {
  const dates: string[] = [];
  let date = today;
  while (weekdayOf(date) !== day) date = addDays(date, 1);
  while (dates.length < CANCELLABLE_DATES) {
    if (!isInRange(passionWeek(date), date)) dates.push(date);
    date = addDays(date, 7);
  }
  return dates;
}
