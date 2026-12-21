"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import {
  loadMoreMyEventsAction,
  loadMoreMyRegistrationsAction,
} from "@/domains/events/actions/pagination";
import type { EventCardItem } from "@/lib/types/pagination";

interface Page {
  items: EventCardItem[];
  nextCursor: string | null;
}

interface MyEventsTabsProps {
  upcomingPage: Page;
  registeredPage: Page;
}

// Upcoming is the user's calendar: everything they saved, registered for, or
// get through a saved Series. Registered is where registrations are managed.
export function MyEventsTabs({
  upcomingPage,
  registeredPage,
}: MyEventsTabsProps) {
  return (
    <Tabs defaultValue="upcoming" className="gap-5 px-4 pt-2">
      <div className="bg-muted/20 sticky top-0 z-10 pt-2 backdrop-blur-sm">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="registered">Registered</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="upcoming">
        <InfiniteEventList
          initialItems={upcomingPage.items}
          initialCursor={upcomingPage.nextCursor}
          loadMore={loadMoreMyEventsAction}
          emptyMessage="Nothing saved yet"
        />
      </TabsContent>
      <TabsContent value="registered">
        <InfiniteEventList
          initialItems={registeredPage.items}
          initialCursor={registeredPage.nextCursor}
          loadMore={loadMoreMyRegistrationsAction}
          emptyMessage="No registrations yet"
        />
      </TabsContent>
    </Tabs>
  );
}
