import { redirect } from "next/navigation";
import { getAbility, getSessionUserId, hasAnyGrant } from "@/domains/roles";
import { PageHeader } from "@/components/page-header";
import { getManageableEventsPaged } from "@/domains/events/dal/manageable";
import { getManageableSeries } from "@/domains/series/dal/manageable";
import { EventsSeriesTabs } from "./_components/events-series-tabs";

export default async function ManageEventsPage() {
  const [userId, ability] = await Promise.all([
    getSessionUserId(),
    getAbility(),
  ]);
  if (!userId) redirect("/");
  if (!hasAnyGrant(ability)) redirect("/");

  const [eventsPage, series] = await Promise.all([
    getManageableEventsPaged(null, ability),
    getManageableSeries(ability),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader title="My events & series" />
      <EventsSeriesTabs
        events={eventsPage.items}
        cursor={eventsPage.nextCursor}
        series={series}
      />
    </div>
  );
}
