"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { getChurchById } from "@/domains/churches/actions/data";
import { AboutTab } from "./about-tab";
import { EventsTab } from "./events-tab";
import { ServicesTab } from "./services-tab";
import { SeriesTab } from "./series-tab";
import { OrganisersTab } from "./organisers-tab";
import { StickyBar } from "@/components/sticky-bar";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface ChurchTabsProps {
  church: ChurchWithDetails;
  canCreateOrganiser: boolean;
}

export function ChurchTabs({ church, canCreateOrganiser }: ChurchTabsProps) {
  // A small Church with no Organisers never sees them, unless it may add one.
  const showOrganisers = church.organisers.length > 0 || canCreateOrganiser;
  return (
    <Tabs defaultValue="about">
      <StickyBar className="px-4">
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="about">About</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="series">Series</TabsTrigger>
          {showOrganisers && (
            <TabsTrigger value="organisers">Organisers</TabsTrigger>
          )}
        </TabsList>
      </StickyBar>

      <div className="px-4 pt-5">
        <TabsContent value="about">
          <AboutTab church={church} />
        </TabsContent>

        <TabsContent value="services">
          <ServicesTab church={church} />
        </TabsContent>

        <TabsContent value="events">
          <EventsTab events={church.events} churchName={church.name} />
        </TabsContent>

        <TabsContent value="series">
          <SeriesTab series={church.series} />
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
