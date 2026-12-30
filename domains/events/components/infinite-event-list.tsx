"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { EventCard, EventCardSkeleton } from "./event-card";
import { SectionHeading } from "@/components/section-heading";
import { EmptyState } from "@/components/empty-state";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";

// What is shown stays when more can't be loaded, such as with no connection;
// scrolling to the end again asks again.
async function tryLoad(loadMore: LoadMoreFn, cursor: string | null) {
  try {
    return await loadMore(cursor);
  } catch (error) {
    unstable_rethrow(error);
    console.error("[InfiniteEventList] loadMore failed:", error);
    return null;
  }
}

interface InfiniteEventListProps {
  initialItems: EventCardItem[];
  initialCursor: string | null;
  loadMore: LoadMoreFn;
  title?: string;
  emptyMessage?: string;
  // What to do about it, such as a Button.
  emptyAction?: React.ReactNode;
}

export function InfiniteEventList({
  initialItems,
  initialCursor,
  loadMore,
  title,
  emptyMessage = "No events",
  emptyAction,
}: InfiniteEventListProps) {
  const [extraItems, setExtraItems] = useState<EventCardItem[]>([]);
  const [cursor, setCursor] = useState(initialCursor);
  const [prevInitialCursor, setPrevInitialCursor] = useState(initialCursor);
  const [isPending, startTransition] = useTransition();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const cursorRef = useRef(initialCursor);
  // Goes up when pages start over, so one asked for before that is dropped.
  const refreshRef = useRef(0);
  const shownRef = useRef({ initialItems, initialCursor, extraCount: 0 });

  // React-idiomatic way to reset accumulated state when the server provides a
  // fresh first page (preferred over useEffect per react.dev/learn/you-might-not-need-an-effect).
  if (prevInitialCursor !== initialCursor) {
    setPrevInitialCursor(initialCursor);
    setExtraItems([]);
    setCursor(initialCursor);
  }

  useEffect(() => {
    cursorRef.current = cursor;
  }, [cursor]);

  // A fresh first page that ends where the last one did: the pages after it are
  // loaded again, as many as were shown. An Event in them may have been changed
  // or deleted, and starting over would lose the user's place.
  useEffect(() => {
    const before = shownRef.current;
    const extraCount = extraItems.length;
    shownRef.current = { initialItems, initialCursor, extraCount };
    if (before.initialItems === initialItems) return;
    const restarted = before.initialCursor !== initialCursor;
    // Nothing to load again, and a page on its way still follows this one.
    if (!restarted && extraCount === 0) return;
    const refresh = ++refreshRef.current;
    loadingRef.current = false;
    if (restarted) return;

    loadingRef.current = true;
    startTransition(async () => {
      const items: EventCardItem[] = [];
      let next = initialCursor;
      while (next && items.length < extraCount) {
        const page = await tryLoad(loadMore, next);
        if (refresh !== refreshRef.current) return;
        if (!page) {
          loadingRef.current = false;
          return;
        }
        items.push(...page.items);
        next = page.nextCursor;
      }
      cursorRef.current = next;
      loadingRef.current = false;
      startTransition(() => {
        setExtraItems(items);
        setCursor(next);
      });
    });
  }, [initialItems, initialCursor, extraItems, loadMore]);

  useEffect(() => {
    if (!cursor) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || loadingRef.current || !cursorRef.current)
          return;
        loadingRef.current = true;
        const refresh = refreshRef.current;
        startTransition(async () => {
          const result = await tryLoad(loadMore, cursorRef.current);
          if (refresh !== refreshRef.current) return;
          loadingRef.current = false;
          if (!result) return;
          cursorRef.current = result.nextCursor;
          startTransition(() => {
            setExtraItems((prev) => [...prev, ...result.items]);
            setCursor(result.nextCursor);
          });
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.unobserve(sentinel);
    // extraItems: the end may still be in view after a page is added, which only
    // a new observer reports.
  }, [cursor, extraItems, loadMore]);

  const items = [...initialItems, ...extraItems];

  if (items.length === 0 && !cursor) {
    return (
      <EmptyState
        icon={<CalendarDays />}
        title={emptyMessage}
        action={emptyAction}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {title && <SectionHeading>{title}</SectionHeading>}
      {items.map((item, index) => (
        <EventCard
          key={item.id}
          priority={index === 0}
          event={{
            ...item,
            churchName: item.church?.name ?? "",
          }}
        />
      ))}
      {cursor && (
        <div ref={sentinelRef}>{isPending && <EventCardSkeleton />}</div>
      )}
    </section>
  );
}
