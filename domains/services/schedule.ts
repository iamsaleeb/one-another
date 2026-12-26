import type { DayOfWeek } from "@prisma/client";
import {
  addDays,
  daysBetween,
  formatDay,
  isInRange,
  LEAD_DAYS,
  passionWeek,
  rangeLabel,
  weekdayOf,
  type DayRange,
} from "@/lib/coptic-calendar";
import { dayInTimeZone } from "@/lib/datetime";
import { detailLabel, PASSION_WEEK_DAYS, serviceLabel } from "./names";

// What a Church's page shows of its services on a given day. Pure: rows and
// the Church's own day and time in, what to draw out.

export interface ServiceFields {
  id: string;
  name: string;
  customName: string;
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

export interface DatedRow extends ServiceFields {
  date: string;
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

export function isOver(
  service: Pick<DatedRow, "date" | "startTime" | "endTime">,
  now: ChurchNow
): boolean {
  const { date, startTime, endTime } = service;
  if (!endTime) return now.day > date;
  const endsOn = endTime <= startTime ? addDays(date, 1) : date;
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
    const key = `${service.name}:${service.customName}`;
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

// The dates that have services, in order, each with its own.
function byDate(services: DatedRow[]): Array<[string, DatedRow[]]> {
  const dates = [...new Set(services.map((s) => s.date))].sort();
  return dates.map((date) => [date, services.filter((s) => s.date === date)]);
}

// "Good Friday · Fri 30 Apr", or "Mon 26 Apr".
export function passionDayLabel(week: DayRange, date: string): string {
  const { label } = PASSION_WEEK_DAYS[daysBetween(week.from, date).length - 1];
  return label ? `${label} · ${formatDay(date)}` : formatDay(date);
}

// From when a date's services show.
export function showsFrom(date: string): string {
  return addDays(date, -LEAD_DAYS);
}

export function scheduleView(
  weekly: WeeklyRow[],
  dated: DatedRow[],
  now: ChurchNow
): ScheduleView {
  const today = now.day;
  const week = passionWeek(today);
  const inWeek = dated.filter((s) => isInRange(week, s.date));
  const hasTab = today >= showsFrom(week.from) && inWeek.length > 0;
  const soon = dated.filter(
    (s) =>
      !isInRange(week, s.date) && !isOver(s, now) && today >= showsFrom(s.date)
  );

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
    passionWeek: hasTab
      ? byDate(inWeek).map(([date, services]) => ({
          key: date,
          label: passionDayLabel(week, date),
          groups: group(services),
        }))
      : null,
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
