"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import { CalendarDays } from "lucide-react";
import { EventCard, EventCardSkeleton } from "./event-card";
import { SectionHeading } from "@/components/section-heading";
import { EmptyState } from "@/components/empty-state";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";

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

  useEffect(() => {
    if (!cursor) return;
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || loadingRef.current || !cursorRef.current)
          return;
        loadingRef.current = true;
        const currentCursor = cursorRef.current;
        startTransition(async () => {
          const result = await loadMore(currentCursor);
          setExtraItems((prev) => [...prev, ...result.items]);
          setCursor(result.nextCursor);
          cursorRef.current = result.nextCursor;
          loadingRef.current = false;
        });
      },
      { threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.unobserve(sentinel);
  }, [cursor, loadMore]);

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
