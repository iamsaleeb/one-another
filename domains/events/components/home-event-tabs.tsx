"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { InfiniteEventList } from "./infinite-event-list";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";
import { StickyTabBar } from "@/components/sticky-tab-bar";

// Saved Events are listed in My Events, not here.
type ActiveFilter = "followed" | "other";

const isActiveFilter = (v: string): v is ActiveFilter =>
  v === "followed" || v === "other";

interface HomeEventTabsProps {
  defaultFilter: "followed" | "other";
  followedPage: { items: EventCardItem[]; nextCursor: string | null };
  otherPage: { items: EventCardItem[]; nextCursor: string | null };
  isAuthenticated: boolean;
  loadMoreFollowed: LoadMoreFn;
  loadMoreOther: LoadMoreFn;
}

export function HomeEventTabs({
  defaultFilter,
  followedPage,
  otherPage,
  isAuthenticated,
  loadMoreFollowed,
  loadMoreOther,
}: HomeEventTabsProps) {
  const [active, setActive] = useState<ActiveFilter>(defaultFilter);

  if (!isAuthenticated) {
    return (
      <InfiniteEventList
        initialItems={otherPage.items}
        initialCursor={otherPage.nextCursor}
        loadMore={loadMoreOther}
        emptyMessage="No upcoming events"
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <StickyTabBar>
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={active}
          onValueChange={(value) => {
            if (isActiveFilter(value)) setActive(value);
          }}
        >
          <ToggleGroupItem
            value="followed"
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            Your churches
          </ToggleGroupItem>
          <ToggleGroupItem
            value="other"
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            All events
          </ToggleGroupItem>
        </ToggleGroup>
      </StickyTabBar>

      {active === "followed" && (
        <InfiniteEventList
          initialItems={followedPage.items}
          initialCursor={followedPage.nextCursor}
          loadMore={loadMoreFollowed}
          emptyMessage="No upcoming events from churches you follow"
        />
      )}
      {active === "other" && (
        <InfiniteEventList
          initialItems={otherPage.items}
          initialCursor={otherPage.nextCursor}
          loadMore={loadMoreOther}
          emptyMessage="No upcoming events"
        />
      )}
    </div>
  );
}
