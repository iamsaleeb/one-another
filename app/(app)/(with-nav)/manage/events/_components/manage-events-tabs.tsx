"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import { EventCardSkeleton } from "@/domains/events/components/event-card";
import { loadMoreManageableEventsAction } from "@/domains/events/actions/pagination";
import type { ManageableSeries } from "@/domains/series/dal/manageable";
import type { EventCardItem } from "@/lib/types/pagination";
import { SeriesList } from "./series-list";

// The tab bar, shared by the screen and its loading state so they line up.
function EventsSeriesTabs({ children }: { children: React.ReactNode }) {
  return (
    <Tabs defaultValue="events">
      <div className="bg-muted/20 sticky top-0 z-10 px-4 pt-2 backdrop-blur-sm">
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
        </TabsList>
      </div>
      <div className="px-4 pt-5 pb-6">{children}</div>
    </Tabs>
  );
}

interface ManageEventsTabsProps {
  events: EventCardItem[];
  cursor: string | null;
  series: ManageableSeries;
}

export function ManageEventsTabs({
  events,
  cursor,
  series,
}: ManageEventsTabsProps) {
  return (
    <EventsSeriesTabs>
      <TabsContent value="events">
        <InfiniteEventList
          initialItems={events}
          initialCursor={cursor}
          loadMore={loadMoreManageableEventsAction}
          emptyMessage="No events yet"
        />
      </TabsContent>
      <TabsContent value="series">
        <SeriesList series={series} />
      </TabsContent>
    </EventsSeriesTabs>
  );
}

export function ManageEventsTabsSkeleton() {
  return (
    <EventsSeriesTabs>
      <TabsContent value="events" className="flex flex-col gap-3">
        <Skeleton className="h-6 w-40" />
        <EventCardSkeleton />
        <EventCardSkeleton />
        <EventCardSkeleton />
      </TabsContent>
    </EventsSeriesTabs>
  );
}
