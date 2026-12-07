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
  const md = (days: number) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(5, 10);
  return { from: md(3), to: md(4) } as NonNullable<
    CategoryDefinition["season"]
  >;
}
