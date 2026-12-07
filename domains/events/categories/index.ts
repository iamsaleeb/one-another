import { z } from "zod";
import type { CategoryDefinition } from "./define";
import { youthMeeting } from "./youth-meeting/definition";
import { bibleStudy } from "./bible-study/definition";
import { servantsMeeting } from "./servants-meeting/definition";
import { camp } from "./camp/definition";

export type { CategoryColors, CategoryDefinition } from "./define";
export { camp };

// Every Category, in the order pickers and filters show them. A Category is
// never removed while Events use it (see docs/adr/0002).
export const CATEGORIES = [
  youthMeeting,
  bibleStudy,
  servantsMeeting,
  camp,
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
