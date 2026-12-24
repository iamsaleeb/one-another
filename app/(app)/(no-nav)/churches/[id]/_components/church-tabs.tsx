"use client";

import {
  Tabs,
  TabsBar,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import type { getChurchById } from "@/domains/churches/actions/data";
import { AboutTab } from "./about-tab";
import { EventsTab } from "./events-tab";
import { ServicesTab } from "./services-tab";
import { SeriesTab } from "./series-tab";
import { OrganisersTab } from "./organisers-tab";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface ChurchTabsProps {
  church: ChurchWithDetails;
  canCreateOrganiser: boolean;
  canCreateEvent: boolean;
  canCreateSeries: boolean;
  isFollowing: boolean;
}

export function ChurchTabs({
  church,
  canCreateOrganiser,
  canCreateEvent,
  canCreateSeries,
  isFollowing,
}: ChurchTabsProps) {
  // A small Church with no Organisers never sees them, unless it may add one.
  const showOrganisers = church.organisers.length > 0 || canCreateOrganiser;
  return (
    <Tabs defaultValue="about">
      <TabsBar>
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="about">About</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
          {showOrganisers && (
            <TabsTrigger value="organisers">Organisers</TabsTrigger>
          )}
        </TabsList>
      </TabsBar>

      <div className="px-4 pt-3 pb-8">
        <TabsContent value="about">
          <AboutTab church={church} />
        </TabsContent>

        <TabsContent value="services">
          <ServicesTab church={church} />
        </TabsContent>

        <TabsContent value="events">
          <EventsTab
            events={church.events}
            churchName={church.name}
            canCreate={canCreateEvent}
            isFollowing={isFollowing}
          />
        </TabsContent>

        <TabsContent value="series">
          <SeriesTab
            series={church.series}
            canCreate={canCreateSeries}
            isFollowing={isFollowing}
          />
        </TabsContent>

        {showOrganisers && (
          <TabsContent value="organisers">
            <OrganisersTab
              churchId={church.id}
              organisers={church.organisers}
              canCreate={canCreateOrganiser}
            />
          </TabsContent>
        )}
      </div>
    </Tabs>
  );
}
