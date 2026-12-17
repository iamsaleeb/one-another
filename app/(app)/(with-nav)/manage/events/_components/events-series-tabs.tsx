"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import { loadMoreManageableEventsAction } from "@/domains/events/actions/pagination";
import type { ManageableSeries } from "@/domains/series/dal/manageable";
import type { EventCardItem } from "@/lib/types/pagination";
import { SeriesList } from "./series-list";

interface EventsSeriesTabsProps {
  events: EventCardItem[];
  cursor: string | null;
  series: ManageableSeries;
}

export function EventsSeriesTabs({
  events,
  cursor,
  series,
}: EventsSeriesTabsProps) {
  return (
    <Tabs defaultValue="events">
      <div className="bg-muted/20 sticky top-0 z-10 px-4 pt-2 backdrop-blur-sm">
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
        </TabsList>
      </div>

      <div className="px-4 pt-5 pb-6">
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
      </div>
    </Tabs>
  );
}
