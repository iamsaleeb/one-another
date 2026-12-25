"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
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
    <Tabs defaultValue={defaultFilter} className="gap-3">
      <TabsBar className="-mx-4">
        <TabsList>
          <TabsTrigger value="followed">Your churches</TabsTrigger>
          <TabsTrigger value="other">All events</TabsTrigger>
        </TabsList>
      </TabsBar>
      <TabsContent value="followed">
        <InfiniteEventList
          initialItems={followedPage.items}
          initialCursor={followedPage.nextCursor}
          loadMore={loadMoreFollowed}
          emptyMessage="No upcoming events from churches you follow"
          emptyAction={
            <Button asChild>
              <Link href="/churches" transitionTypes={["fade"]}>
                Find churches to follow
              </Link>
            </Button>
          }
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
