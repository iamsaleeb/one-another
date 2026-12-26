"use client";

import { useState } from "react";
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
import type { ScheduleView } from "@/domains/services/schedule";
import { ServicesTab } from "./services-tab";
import { PassionWeekTab } from "./passion-week-tab";
import { SeriesTab } from "./series-tab";
import { OrganisersTab } from "./organisers-tab";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface ChurchTabsProps {
  church: ChurchWithDetails;
  services: ScheduleView;
  canManageServices: boolean;
  canCreateOrganiser: boolean;
  canCreateEvent: boolean;
  canCreateSeries: boolean;
  isFollowing: boolean;
}

export function ChurchTabs({
  church,
  services,
  canManageServices,
  canCreateOrganiser,
  canCreateEvent,
  canCreateSeries,
  isFollowing,
}: ChurchTabsProps) {
  const [tab, setTab] = useState("about");
  const { passionWeek } = services;
  // A small Church with no Organisers never sees them, unless it may add one.
  const showOrganisers = church.organisers.length > 0 || canCreateOrganiser;
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsBar>
        <TabsList variant="line" className="w-full">
          <TabsTrigger value="about">About</TabsTrigger>
          <TabsTrigger value="services">Services</TabsTrigger>
          {passionWeek && (
            <TabsTrigger value="passion-week">Passion Week</TabsTrigger>
          )}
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
          <ServicesTab
            churchId={church.id}
            view={services}
            canManage={canManageServices}
            onOpenPassionWeek={() => setTab("passion-week")}
          />
        </TabsContent>

        {passionWeek && (
          <TabsContent value="passion-week">
            <PassionWeekTab
              churchId={church.id}
              days={passionWeek}
              canManage={canManageServices}
            />
          </TabsContent>
        )}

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
