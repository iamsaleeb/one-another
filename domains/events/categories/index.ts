import { z } from "zod";
import type { CategoryDefinition } from "./define";
import { youthMeeting } from "./youth-meeting/definition";
import { bibleStudy } from "./bible-study/definition";
import { servantsMeeting } from "./servants-meeting/definition";
import { camp } from "./camp/definition";
import { christmasCarols } from "./christmas-carols/definition";
import { isInSeason, seasonLabel } from "./season";

export type { CategoryColors, CategoryDefinition } from "./define";
export { camp };

// Every Category, in the order pickers and filters show them. A Category is
// never removed while Events use it (see docs/adr/0002).
export const CATEGORIES = [
  youthMeeting,
  bibleStudy,
  servantsMeeting,
  camp,
  christmasCarols,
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
    console.error(`Unknown event category id: ${id}`);
  }
  return "Event";
}

// Category ids whose label contains the search text, ignoring case.
export function categoryIdsMatching(text: string): CategoryId[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [];
  return CATEGORIES.filter((c) => c.label.toLowerCase().includes(needle)).map(
    (c) => c.id
  );
}

// Whether a Category may be chosen now: not retired, and in its Season if it
// has one. Taken on the calendar of `timeZone` (UTC if none).
export function isOpen(
  category: CategoryDefinition,
  now: Date,
  timeZone?: string | null
): boolean {
  if (category.retired) return false;
  return !category.season || isInSeason(category.season, now, timeZone);
}

// Open every day of the year: not retired, and with no Season.
export function isAlwaysOpen(category: CategoryDefinition): boolean {
  return !category.retired && !category.season;
}

// The Categories that may be chosen now, for pickers and search filters.
export function openCategories(
  now: Date,
  timeZone?: string | null
): Array<CategoryDefinition<CategoryId>> {
  return CATEGORIES.filter((c) => isOpen(c, now, timeZone));
}

// Why a Category can't be chosen now, or null if it can.
export function whyClosed(
  id: string,
  now: Date,
  timeZone?: string | null
): string | null {
  const category = getCategory(id);
  if (!category || isOpen(category, now, timeZone)) return null;
  return closedMessage(category);
}

// The field error for choosing a Category that is closed now, or null. A
// Category is chosen when an Event or Series is created in it, when it is
// changed to it, and when a draft Event is first published; each time it must
// be open on `now`, on the calendar of the zone the form was filled in.
export function closedCategoryError(
  id: string | undefined,
  now: Date,
  timeZone?: string | null
): { fieldErrors: { category: string[] } } | null {
  const reason = id ? whyClosed(id, now, timeZone) : null;
  return reason ? { fieldErrors: { category: [reason] } } : null;
}

// What to tell someone holding a Category that is closed.
export function closedMessage(category: CategoryDefinition): string {
  if (category.retired || !category.season)
    return `${category.label} is no longer offered`;
  return `${category.label} can only be chosen ${seasonLabel(category.season)}`;
}
