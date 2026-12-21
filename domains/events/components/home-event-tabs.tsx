"use client";

import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { NearEvents } from "./near-events";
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
  return (
    <Tabs
      defaultValue={isAuthenticated ? defaultFilter : "other"}
      className="gap-5"
    >
      <TabsBar className="-mx-4">
        <TabsList>
          {isAuthenticated && (
            <TabsTrigger value="followed">Your churches</TabsTrigger>
          )}
          <TabsTrigger value="other">All events</TabsTrigger>
          <TabsTrigger value="near">Near me</TabsTrigger>
        </TabsList>
      </TabsBar>
      {isAuthenticated && (
        <TabsContent value="followed">
          <InfiniteEventList
            initialItems={followedPage.items}
            initialCursor={followedPage.nextCursor}
            loadMore={loadMoreFollowed}
            emptyMessage="No upcoming events from churches you follow"
          />
        </TabsContent>
      )}
      <TabsContent value="other">
        <InfiniteEventList
          initialItems={otherPage.items}
          initialCursor={otherPage.nextCursor}
          loadMore={loadMoreOther}
          emptyMessage="No upcoming events"
        />
      </TabsContent>
      <TabsContent value="near">
        <NearEvents />
      </TabsContent>
    </Tabs>
  );
}
