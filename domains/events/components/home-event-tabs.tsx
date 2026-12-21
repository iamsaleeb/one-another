"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InfiniteEventList } from "./infinite-event-list";
import type { EventCardItem, LoadMoreFn } from "@/lib/types/pagination";

interface HomeEventTabsProps {
  defaultFilter: "followed" | "other";
  followedPage: { items: EventCardItem[]; nextCursor: string | null };
  otherPage: { items: EventCardItem[]; nextCursor: string | null };
  isAuthenticated: boolean;
  loadMoreFollowed: LoadMoreFn;
  loadMoreOther: LoadMoreFn;
}

// Saved Events are listed in My Events, not here.
export function HomeEventTabs({
  defaultFilter,
  followedPage,
  otherPage,
  isAuthenticated,
  loadMoreFollowed,
  loadMoreOther,
}: HomeEventTabsProps) {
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
    <Tabs defaultValue={defaultFilter} className="gap-5">
      <div className="bg-muted/20 sticky top-0 z-10 pt-2 backdrop-blur-sm">
        <TabsList>
          <TabsTrigger value="followed">Your churches</TabsTrigger>
          <TabsTrigger value="other">All events</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="followed">
        <InfiniteEventList
          initialItems={followedPage.items}
          initialCursor={followedPage.nextCursor}
          loadMore={loadMoreFollowed}
          emptyMessage="No upcoming events from churches you follow"
        />
      </TabsContent>
      <TabsContent value="other">
        <InfiniteEventList
          initialItems={otherPage.items}
          initialCursor={otherPage.nextCursor}
          loadMore={loadMoreOther}
          emptyMessage="No upcoming events"
        />
      </TabsContent>
    </Tabs>
  );
}
