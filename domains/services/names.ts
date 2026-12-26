import type { PassionWeekDay } from "@prisma/client";
import {
  addDays,
  christmas,
  daysBetween,
  nextDay,
  weekdayOf,
  type CalendarDay,
} from "../../lib/coptic-calendar"; // relative, for prisma/seed.ts

// The names of the services Coptic churches hold, so nobody types them. A
// service stores only its name's id; never change or remove one in use.
export interface ServiceName {
  id: string;
  label: string;
  // Held on any day: offered for every week, for one date and in Passion Week.
  regular?: boolean;
  // Only offered in Passion Week, on the day the admin puts it.
  passionWeek?: boolean;
  // A feast's: the dates it is next held on, today included. What is saved of a
  // feast has no date, so it comes back each year.
  dates?: (today: string) => string[];
}

const on =
  (name: CalendarDay) =>
  (today: string): string[] => [nextDay(name, today)];

// Held the evening before the feast.
const eveOf =
  (name: CalendarDay) =>
  (today: string): string[] => [addDays(nextDay(name, addDays(today, 1)), -1)];

// The Saturday nights of Kiahk still to come, up to Nativity's eve.
function kiahkSaturdays(today: string): string[] {
  const saturdays = ({ from, to }: { from: string; to: string }) =>
    daysBetween(from, addDays(to, -1)).filter(
      (day) => day >= today && weekdayOf(day) === "SATURDAY"
    );
  const now = christmas(today);
  const left = saturdays(now);
  return left.length > 0 ? left : saturdays(christmas(addDays(now.to, 1)));
}

// Its three days, or those left once it has begun.
function jonahsFast(today: string): string[] {
  const monday = nextDay("JONAHS_FAST", addDays(today, -2));
  return daysBetween(monday, addDays(monday, 2)).filter((day) => day >= today);
}

// Written when a service isn't in the list: the admin names it.
export const OTHER = "OTHER";

const NAMES = [
  { id: "DIVINE_LITURGY", label: "Divine Liturgy", regular: true },
  { id: "VESPERS", label: "Vespers", regular: true },
  { id: "MATINS", label: "Matins", regular: true },
  {
    id: "MIDNIGHT_PRAISES",
    label: "Midnight Praises (Tasbeha)",
    regular: true,
  },
  { id: "SUNDAY_SCHOOL", label: "Sunday School", regular: true },

  // Feasts and seasons, in the order of the year from Kiahk.
  {
    id: "KIAHK_PRAISES",
    label: "Kiahk Praises (7 & 4)",
    dates: kiahkSaturdays,
  },
  {
    id: "NEW_YEARS_EVE",
    label: "New Year's Eve",
    dates: (today) => [`${today.slice(0, 4)}-12-31`],
  },
  { id: "NATIVITY", label: "Nativity Liturgy", dates: eveOf("NATIVITY") },
  {
    id: "CIRCUMCISION",
    label: "Circumcision Liturgy",
    dates: on("CIRCUMCISION"),
  },
  { id: "EPIPHANY", label: "Epiphany Liturgy", dates: eveOf("EPIPHANY") },
  {
    id: "WEDDING_AT_CANA",
    label: "Wedding at Cana Liturgy",
    dates: on("WEDDING_AT_CANA"),
  },
  {
    id: "ENTRANCE_INTO_THE_TEMPLE",
    label: "Entrance into the Temple Liturgy",
    dates: on("ENTRANCE_INTO_THE_TEMPLE"),
  },
  { id: "JONAHS_FAST", label: "Jonah's Fast Liturgy", dates: jonahsFast },
  {
    id: "ANNUNCIATION",
    label: "Annunciation Liturgy",
    dates: on("ANNUNCIATION"),
  },
  {
    id: "UNCTION",
    label: "General Unction of the Sick",
    dates: on("LAST_FRIDAY_OF_LENT"),
  },

  // Passion Week.
  {
    id: "PALM_VESPERS",
    label: "Vespers of Palm Sunday",
    passionWeek: true,
  },
  {
    id: "GENERAL_FUNERAL",
    label: "General Funeral",
    passionWeek: true,
  },
  { id: "MORNING_PASCHA", label: "Morning Pascha", passionWeek: true },
  { id: "EVENING_PASCHA", label: "Evening Pascha", passionWeek: true },
  { id: "LAKKAN", label: "Lakkan", passionWeek: true },
  {
    id: "GOOD_FRIDAY_PRAYERS",
    label: "Good Friday Prayers",
    passionWeek: true,
  },
  {
    id: "APOCALYPSE_NIGHT",
    label: "Apocalypse Night",
    passionWeek: true,
  },
  {
    id: "RESURRECTION_LITURGY",
    label: "Resurrection Liturgy",
    passionWeek: true,
  },

  {
    id: "THOMAS_SUNDAY",
    label: "Thomas Sunday Liturgy",
    dates: on("THOMAS_SUNDAY"),
  },
  {
    id: "ENTRANCE_INTO_EGYPT",
    label: "Entrance into Egypt Liturgy",
    dates: on("ENTRANCE_INTO_EGYPT"),
  },
  { id: "ASCENSION", label: "Ascension Liturgy", dates: on("ASCENSION") },
  { id: "PENTECOST", label: "Pentecost Liturgy", dates: on("PENTECOST") },
  {
    id: "APOSTLES",
    label: "Apostles' Feast Liturgy",
    dates: on("APOSTLES"),
  },
  {
    id: "TRANSFIGURATION",
    label: "Transfiguration Liturgy",
    dates: on("TRANSFIGURATION"),
  },
  { id: "ST_MARY", label: "St Mary's Feast Liturgy", dates: on("ST_MARY") },
  { id: "NAYROUZ", label: "Nayrouz Liturgy", dates: on("NAYROUZ") },

  { id: OTHER, label: "Other", regular: true },
] as const satisfies readonly ServiceName[];

export type ServiceNameId = (typeof NAMES)[number]["id"];

export const SERVICE_NAMES: ReadonlyArray<ServiceName & { id: ServiceNameId }> =
  NAMES;

export const REGULAR_NAMES = SERVICE_NAMES.filter((n) => n.regular);
export const FEAST_NAMES = SERVICE_NAMES.filter((n) => n.dates);
export const PASSION_WEEK_NAMES = SERVICE_NAMES.filter(
  (n) => n.regular || n.passionWeek
);

const byId = new Map<string, ServiceName>(SERVICE_NAMES.map((n) => [n.id, n]));

export function serviceLabel(service: {
  name: string;
  customName?: string;
}): string {
  if (service.name === OTHER && service.customName) return service.customName;
  return byId.get(service.name)?.label ?? "Service";
}

export function isFeast(name: string): boolean {
  return byId.get(name)?.dates !== undefined;
}

// The dates a feast is next held on, today included. Empty for another name.
export function feastDates(name: string, today: string): string[] {
  return byId.get(name)?.dates?.(today) ?? [];
}

export const LANGUAGES = {
  ENGLISH: "English",
  ARABIC: "Arabic",
  COPTIC: "Coptic",
  MIXED: "Mixed",
} as const;

export type LanguageId = keyof typeof LANGUAGES;

// Notes to tap rather than type.
export const NOTE_SUGGESTIONS = ["Kids", "Youth", "Families"] as const;

// What tells apart two of the same service: "Kids · English".
export function detailLabel(service: {
  language: string;
  note: string;
}): string {
  const language = LANGUAGES[service.language as LanguageId];
  return [service.note, language].filter(Boolean).join(" · ");
}

// The services usually held each day of Passion Week, from Lazarus Saturday
// to Easter Sunday. A day with no label goes by its date alone.
export const PASSION_WEEK_DAYS: ReadonlyArray<{
  day: PassionWeekDay;
  label?: string;
  services: readonly ServiceNameId[];
}> = [
  {
    day: "LAZARUS_SATURDAY",
    label: "Lazarus Saturday",
    services: ["DIVINE_LITURGY", "PALM_VESPERS"],
  },
  {
    day: "PALM_SUNDAY",
    label: "Palm Sunday",
    services: ["DIVINE_LITURGY", "GENERAL_FUNERAL", "EVENING_PASCHA"],
  },
  { day: "MONDAY", services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  { day: "TUESDAY", services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  { day: "WEDNESDAY", services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  {
    day: "COVENANT_THURSDAY",
    label: "Covenant Thursday",
    services: ["MORNING_PASCHA", "LAKKAN", "DIVINE_LITURGY", "EVENING_PASCHA"],
  },
  {
    day: "GOOD_FRIDAY",
    label: "Good Friday",
    services: ["GOOD_FRIDAY_PRAYERS", "APOCALYPSE_NIGHT"],
  },
  {
    day: "BRIGHT_SATURDAY",
    label: "Bright Saturday",
    services: ["DIVINE_LITURGY", "RESURRECTION_LITURGY"],
  },
  { day: "EASTER_SUNDAY", label: "Easter Sunday", services: [] },
];
