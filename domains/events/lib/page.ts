import type { EventCardItem } from "@/lib/types/pagination";

// Paging an Event list by the last Event shown. The query must end its order
// with the id: Events can start at the same time, and a page would otherwise
// skip or repeat them.
export const PAGE_SIZE = 10;

export interface Page<T = EventCardItem> {
  items: T[];
  nextCursor: string | null;
}

// What to ask for: one more than a page, which says whether another follows.
export function pageArgs(cursor: string | null) {
  return {
    take: PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  };
}

export function toPage<T extends { id: string }>(rows: T[]): Page<T> {
  const items = rows.slice(0, PAGE_SIZE);
  return {
    items,
    nextCursor: rows.length > PAGE_SIZE ? (items.at(-1)?.id ?? null) : null,
  };
}
