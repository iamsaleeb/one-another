import { z } from "zod";
import type { CategoryDefinition } from "./define";
import { youthMeeting } from "./youth-meeting/definition";
import { bibleStudy } from "./bible-study/definition";
import { servantsMeeting } from "./servants-meeting/definition";
import { camp } from "./camp/definition";
import { christmasCarols } from "./christmas-carols/definition";
import { passionWeekCategory } from "./passion-week/definition";
import { choosingWindow, isInSeason, rangeLabel } from "./season";
import { isInRange } from "@/lib/coptic-calendar";
import { toneClass } from "@/lib/tones";

export type { CategoryDefinition } from "./define";

// Every Category, in the order pickers and filters show them. A Category is
// never removed while Events use it (see docs/adr/0002).
export const CATEGORIES = [
  youthMeeting,
  bibleStudy,
  servantsMeeting,
  camp,
  christmasCarols,
  passionWeekCategory,
] as const;

type AnyCategory = (typeof CATEGORIES)[number];
export type CategoryId = AnyCategory["id"];
export type CategoryById<Id extends CategoryId> = Extract<
  AnyCategory,
  { id: Id }
>;
// The Categories that declare Category details.
export type CategoryIdWithDetails = Extract<
  AnyCategory,
  { details: object }
>["id"];

export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [
  CategoryId,
  ...CategoryId[],
];

// A Category an Event or Series may be given.
export const categoryIdSchema = z.enum(CATEGORY_IDS, {
  error: "Category is required",
});

const byId = new Map<string, CategoryDefinition<CategoryId>>(
  CATEGORIES.map((c) => [c.id, c])
);

export function getCategory(
  id: string | null | undefined
): CategoryDefinition<CategoryId> | undefined {
  return id ? byId.get(id) : undefined;
}

export function isCategoryId(id: unknown): id is CategoryId {
  return typeof id === "string" && byId.has(id);
}

const warned = new Set<string>();

// The label shown for a stored Category id. An id no definition knows (one
// removed from code too early) shows as a plain "Event", and is reported once.
export function categoryLabel(id: string | null | undefined): string {
  const category = getCategory(id);
  if (category) return category.label;
  if (id && !warned.has(id)) {
    warned.add(id);
    console.error("Unknown event category id: %s", id);
  }
  return "Event";
}

// The accent class for a stored Category id; the brand's for an unknown one.
export function categoryTone(
  id: string | null | undefined
): string | undefined {
  return toneClass(getCategory(id)?.tone);
}

// Category ids whose label contains the search text, ignoring case.
export function categoryIdsMatching(text: string): CategoryId[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [];
  return CATEGORIES.filter((c) => c.label.toLowerCase().includes(needle)).map(
    (c) => c.id
  );
}

// Whether a Category may be chosen on the day `today` (see todayIn): not
// retired, and in its Season or the 4 weeks before it if it has one.
export function isOpen(category: CategoryDefinition, today: string): boolean {
  if (category.retired) return false;
  return (
    !category.season || isInRange(choosingWindow(category.season, today), today)
  );
}

// Whether members are offered its search filter on the day `today`: not
// retired, and in its Season if it has one.
export function isShown(category: CategoryDefinition, today: string): boolean {
  if (category.retired) return false;
  return !category.season || isInSeason(category.season, today);
}

// Open every day of the year: not retired, and with no Season.
export function isAlwaysOpen(category: CategoryDefinition): boolean {
  return !category.retired && !category.season;
}

// The Categories that may be chosen on `today`, for pickers.
export function openCategories(
  today: string
): Array<CategoryDefinition<CategoryId>> {
  return CATEGORIES.filter((c) => isOpen(c, today));
}

// The Categories to offer as search filters on `today`.
export function shownCategories(
  today: string
): Array<CategoryDefinition<CategoryId>> {
  return CATEGORIES.filter((c) => isShown(c, today));
}

// A Category being saved on an Event or Series. It is chosen, and so must be
// open, when the Event or Series is created (no `previous`), when it changes
// Category, and when a draft Event is first published.
export interface CategoryChoice {
  category: string | undefined;
  previous?: string;
  publishing?: boolean;
}

// The field error for a choice of a Category closed on `today`, or null.
// `today` is taken on the calendar of the zone the form was filled in.
export function categoryChoiceError(
  { category: id, previous, publishing = false }: CategoryChoice,
  today: string
): { fieldErrors: { category: string[] } } | null {
  const chosen = previous === undefined || id !== previous || publishing;
  const category = chosen ? getCategory(id) : undefined;
  if (!category || isOpen(category, today)) return null;
  return { fieldErrors: { category: [closedMessage(category, today)] } };
}

// What to tell someone holding a Category that is closed on `today`.
export function closedMessage(
  category: CategoryDefinition,
  today: string
): string {
  if (category.retired || !category.season)
    return `${category.label} is no longer offered`;
  return `${category.label} can only be chosen ${rangeLabel(choosingWindow(category.season, today))}`;
}
