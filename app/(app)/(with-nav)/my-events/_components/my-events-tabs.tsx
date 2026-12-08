"use client";

import { useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { InfiniteEventList } from "@/domains/events/components/infinite-event-list";
import {
  loadMoreMyEventsAction,
  loadMoreMyRegistrationsAction,
} from "@/domains/events/actions/pagination";
import type { EventCardItem } from "@/lib/types/pagination";
import { StickyTabBar } from "@/components/sticky-tab-bar";

type ActiveFilter = "upcoming" | "registered";

const isActiveFilter = (v: string): v is ActiveFilter =>
  v === "upcoming" || v === "registered";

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
  const [active, setActive] = useState<ActiveFilter>("upcoming");

  return (
    <div className="flex flex-col gap-5 px-4 pt-2">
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
            value="upcoming"
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            Upcoming
          </ToggleGroupItem>
          <ToggleGroupItem
            value="registered"
            className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
          >
            Registered
          </ToggleGroupItem>
        </ToggleGroup>
      </StickyTabBar>

      {active === "upcoming" && (
        <InfiniteEventList
          initialItems={upcomingPage.items}
          initialCursor={upcomingPage.nextCursor}
          loadMore={loadMoreMyEventsAction}
          emptyMessage="Nothing saved yet"
        />
      )}
      {active === "registered" && (
        <InfiniteEventList
          initialItems={registeredPage.items}
          initialCursor={registeredPage.nextCursor}
          loadMore={loadMoreMyRegistrationsAction}
          emptyMessage="No registrations yet"
        />
      )}
    </div>
  );
}
