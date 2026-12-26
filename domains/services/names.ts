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
  // Offered for every week. All of them are offered for a date.
  weekly?: boolean;
  // The dates it is next held on, today included, to fill in for the admin.
  suggest?: (today: string) => string[];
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

function jonahsFast(today: string): string[] {
  const monday = nextDay("JONAHS_FAST", today);
  return daysBetween(monday, addDays(monday, 2));
}

// Written when a service isn't in the list: the admin names it.
export const OTHER = "OTHER";

const NAMES = [
  { id: "DIVINE_LITURGY", label: "Divine Liturgy", weekly: true },
  { id: "VESPERS", label: "Vespers", weekly: true },
  { id: "MATINS", label: "Matins", weekly: true },
  {
    id: "MIDNIGHT_PRAISES",
    label: "Midnight Praises (Tasbeha)",
    weekly: true,
  },
  { id: "SUNDAY_SCHOOL", label: "Sunday School", weekly: true },

  // Feasts and seasons, in the order of the year from Kiahk.
  {
    id: "KIAHK_PRAISES",
    label: "Kiahk Praises (7 & 4)",
    suggest: kiahkSaturdays,
  },
  {
    id: "NEW_YEARS_EVE",
    label: "New Year's Eve",
    suggest: (today) => [`${today.slice(0, 4)}-12-31`],
  },
  { id: "NATIVITY", label: "Nativity Liturgy", suggest: eveOf("NATIVITY") },
  {
    id: "CIRCUMCISION",
    label: "Circumcision Liturgy",
    suggest: on("CIRCUMCISION"),
  },
  { id: "EPIPHANY", label: "Epiphany Liturgy", suggest: eveOf("EPIPHANY") },
  {
    id: "WEDDING_AT_CANA",
    label: "Wedding at Cana Liturgy",
    suggest: on("WEDDING_AT_CANA"),
  },
  {
    id: "ENTRANCE_INTO_THE_TEMPLE",
    label: "Entrance into the Temple Liturgy",
    suggest: on("ENTRANCE_INTO_THE_TEMPLE"),
  },
  { id: "JONAHS_FAST", label: "Jonah's Fast Liturgy", suggest: jonahsFast },
  {
    id: "ANNUNCIATION",
    label: "Annunciation Liturgy",
    suggest: on("ANNUNCIATION"),
  },
  {
    id: "UNCTION",
    label: "General Unction of the Sick",
    suggest: on("LAST_FRIDAY_OF_LENT"),
  },

  // Passion Week.
  {
    id: "PALM_VESPERS",
    label: "Vespers of Palm Sunday",
    suggest: on("LAZARUS_SATURDAY"),
  },
  {
    id: "GENERAL_FUNERAL",
    label: "General Funeral",
    suggest: on("PALM_SUNDAY"),
  },
  { id: "MORNING_PASCHA", label: "Morning Pascha" },
  { id: "EVENING_PASCHA", label: "Evening Pascha" },
  { id: "LAKKAN", label: "Lakkan", suggest: on("COVENANT_THURSDAY") },
  {
    id: "GOOD_FRIDAY_PRAYERS",
    label: "Good Friday Prayers",
    suggest: on("GOOD_FRIDAY"),
  },
  {
    id: "APOCALYPSE_NIGHT",
    label: "Apocalypse Night",
    suggest: on("GOOD_FRIDAY"),
  },
  {
    id: "RESURRECTION_LITURGY",
    label: "Resurrection Liturgy",
    suggest: eveOf("EASTER"),
  },

  {
    id: "THOMAS_SUNDAY",
    label: "Thomas Sunday Liturgy",
    suggest: on("THOMAS_SUNDAY"),
  },
  {
    id: "ENTRANCE_INTO_EGYPT",
    label: "Entrance into Egypt Liturgy",
    suggest: on("ENTRANCE_INTO_EGYPT"),
  },
  { id: "ASCENSION", label: "Ascension Liturgy", suggest: on("ASCENSION") },
  { id: "PENTECOST", label: "Pentecost Liturgy", suggest: on("PENTECOST") },
  {
    id: "APOSTLES",
    label: "Apostles' Feast Liturgy",
    suggest: on("APOSTLES"),
  },
  {
    id: "TRANSFIGURATION",
    label: "Transfiguration Liturgy",
    suggest: on("TRANSFIGURATION"),
  },
  { id: "ST_MARY", label: "St Mary's Feast Liturgy", suggest: on("ST_MARY") },
  { id: "NAYROUZ", label: "Nayrouz Liturgy", suggest: on("NAYROUZ") },

  { id: OTHER, label: "Other", weekly: true },
] as const satisfies readonly ServiceName[];

export type ServiceNameId = (typeof NAMES)[number]["id"];

export const SERVICE_NAMES: ReadonlyArray<ServiceName & { id: ServiceNameId }> =
  NAMES;

export const SERVICE_NAME_IDS = SERVICE_NAMES.map((n) => n.id) as [
  ServiceNameId,
  ...ServiceNameId[],
];

const byId = new Map<string, ServiceName>(SERVICE_NAMES.map((n) => [n.id, n]));

export function serviceLabel(service: {
  name: string;
  customName: string;
}): string {
  if (service.name === OTHER && service.customName) return service.customName;
  return byId.get(service.name)?.label ?? "Service";
}

// Empty for a name that has no day of its own.
export function suggestDates(name: string, today: string): string[] {
  return byId.get(name)?.suggest?.(today) ?? [];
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
  label?: string;
  services: readonly ServiceNameId[];
}> = [
  { label: "Lazarus Saturday", services: ["DIVINE_LITURGY", "PALM_VESPERS"] },
  {
    label: "Palm Sunday",
    services: ["DIVINE_LITURGY", "GENERAL_FUNERAL", "EVENING_PASCHA"],
  },
  { services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  { services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  { services: ["MORNING_PASCHA", "EVENING_PASCHA"] },
  {
    label: "Covenant Thursday",
    services: ["MORNING_PASCHA", "LAKKAN", "DIVINE_LITURGY", "EVENING_PASCHA"],
  },
  {
    label: "Good Friday",
    services: ["GOOD_FRIDAY_PRAYERS", "APOCALYPSE_NIGHT"],
  },
  {
    label: "Bright Saturday",
    services: ["DIVINE_LITURGY", "RESURRECTION_LITURGY"],
  },
  { label: "Easter Sunday", services: [] },
];
