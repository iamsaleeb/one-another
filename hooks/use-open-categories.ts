"use client";

import { useSyncExternalStore } from "react";
import {
  CATEGORIES,
  isAlwaysOpen,
  openCategories,
  shownCategories,
  type CategoryDefinition,
  type CategoryId,
} from "@/domains/events/categories";
import { todayIn } from "@/domains/events/categories/season";
import { browserTimeZone } from "@/lib/datetime";

// Never changes while a page is open; a Season opening at midnight shows on
// the next visit.
const subscribe = () => () => {};

// Before hydration, only the Categories open all year: the server can't know
// the visitor's day, and both renders must agree.
const ALWAYS_OPEN = CATEGORIES.filter(isAlwaysOpen)
  .map((c) => c.id)
  .join(",");

// As one string, so the snapshot is the same value while nothing changes.
function idsToday(
  list: (today: string) => Array<CategoryDefinition<CategoryId>>
): string {
  return list(todayIn(new Date(), browserTimeZone()))
    .map((c) => c.id)
    .join(",");
}
const openNow = () => idsToday(openCategories);
const shownNow = () => idsToday(shownCategories);

// The Categories that may be chosen today, on the visitor's calendar: the
// same zone the wizard sends with a save, which the server checks against
// (see Season in GLOSSARY.md). `keep` is listed too, open or not, so a value
// already chosen stays visible; `isOpen` tells it apart.
export function useOpenCategories(keep?: string | null): {
  categories: Array<CategoryDefinition<CategoryId>>;
  isOpen: (id: string) => boolean;
} {
  const open = new Set(
    useSyncExternalStore(subscribe, openNow, () => ALWAYS_OPEN).split(",")
  );
  return {
    categories: CATEGORIES.filter((c) => open.has(c.id) || c.id === keep),
    isOpen: (id) => open.has(id),
  };
}

// The Categories to offer as search filters today: a seasonal one only during
// its Season. `keep` is listed too, so a filter already on stays.
export function useShownCategories(
  keep?: string | null
): Array<CategoryDefinition<CategoryId>> {
  const shown = new Set(
    useSyncExternalStore(subscribe, shownNow, () => ALWAYS_OPEN).split(",")
  );
  return CATEGORIES.filter((c) => shown.has(c.id) || c.id === keep);
}
