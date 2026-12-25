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

const browseEvents = (
  <Button asChild>
    <Link href="/" transitionTypes={["fade"]}>
      Browse events
    </Link>
  </Button>
);

// Upcoming is the user's calendar: everything they saved, registered for, or
// get through a saved Series. Registered is where registrations are managed.
export function MyEventsTabs({
  upcomingPage,
  registeredPage,
}: MyEventsTabsProps) {
  return (
    <Tabs defaultValue="upcoming" className="gap-3 px-4">
      <TabsBar className="-mx-4">
        <TabsList>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="registered">Registered</TabsTrigger>
        </TabsList>
      </TabsBar>
      <TabsContent value="upcoming">
        <InfiniteEventList
          initialItems={upcomingPage.items}
          initialCursor={upcomingPage.nextCursor}
          loadMore={loadMoreMyEventsAction}
          emptyMessage="Nothing saved yet"
          emptyAction={browseEvents}
        />
      </TabsContent>
      <TabsContent value="registered">
        <InfiniteEventList
          initialItems={registeredPage.items}
          initialCursor={registeredPage.nextCursor}
          loadMore={loadMoreMyRegistrationsAction}
          emptyMessage="No registrations yet"
          emptyAction={browseEvents}
        />
      </TabsContent>
    </Tabs>
  );
}
