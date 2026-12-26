import { addDays } from "@/lib/coptic-calendar";
import {
  getCategory,
  type CategoryDefinition,
} from "@/domains/events/categories";

const restores: Array<() => void> = [];

// Changes a Category's definition for one test, e.g. to retire it or give it
// a Season. Undone by restoreCategories(), which every test file using this
// calls afterEach.
export function alterCategory(
  id: string,
  patch: Partial<Pick<CategoryDefinition, "season" | "retired">>
): void {
  const category = getCategory(id);
  if (!category) throw new Error(`No Category ${id}`);
  const before = { season: category.season, retired: category.retired };
  Object.assign(category, patch);
  restores.push(() => Object.assign(category, before));
}

export function restoreCategories(): void {
  for (const restore of restores.splice(0).reverse()) restore();
}

// A Season that does not include today, anywhere on Earth.
export function seasonNotToday(): NonNullable<CategoryDefinition["season"]> {
  // Past the 4 weeks before it that a Category may already be chosen in.
  return (today) => ({ from: addDays(today, 40), to: addDays(today, 41) });
}
