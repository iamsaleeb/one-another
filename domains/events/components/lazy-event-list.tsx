"use client";

import { useEffect, useState } from "react";
import { NearError } from "@/domains/locations/components/near-error";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";
import { EventCardSkeleton } from "./event-card";
import { InfiniteEventList } from "./infinite-event-list";

interface Page {
  items: EventCardItem[];
  nextCursor: string | null;
}

// An InfiniteEventList that fetches its own first page, so a list nobody
// opens costs nothing. `loadMore` must be the same function on every render.
export function LazyEventList({
  loadMore,
  emptyMessage,
}: {
  loadMore: LoadMoreFn;
  emptyMessage: string;
}) {
  const [first, setFirst] = useState<{
    from: LoadMoreFn;
    attempt: number;
    page?: Page;
  }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    loadMore(null).then(
      (page) => !stale && setFirst({ from: loadMore, attempt, page }),
      () => !stale && setFirst({ from: loadMore, attempt })
    );
    return () => {
      stale = true;
    };
  }, [loadMore, attempt]);

  // A page from another list, or an earlier try, says nothing about this one.
  if (first?.from !== loadMore || first.attempt !== attempt)
    return <EventCardSkeleton />;
  if (!first.page)
    return (
      <NearError onRetry={() => setAttempt((a) => a + 1)}>
        Couldn&apos;t load events.
      </NearError>
    );
  return (
    <InfiniteEventList
      initialItems={first.page.items}
      initialCursor={first.page.nextCursor}
      loadMore={loadMore}
      emptyMessage={emptyMessage}
    />
  );
}
