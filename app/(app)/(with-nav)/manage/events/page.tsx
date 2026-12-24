import { canCreateSomewhere, requireSignedIn } from "@/domains/roles";
import { PageHeader } from "@/components/page-header";
import { getManageableEventsPaged } from "@/domains/events/dal/manageable";
import { getManageableSeries } from "@/domains/series/dal/manageable";
import { ManageEventsTabs } from "./_components/manage-events-tabs";

export default async function ManageEventsPage() {
  const { ability } = await requireSignedIn();

  const [eventsPage, series] = await Promise.all([
    getManageableEventsPaged(null, ability),
    getManageableSeries(ability),
  ]);

  return (
    <div className="flex flex-col">
      <PageHeader title="My Events & Series" />
      <ManageEventsTabs
        events={eventsPage.items}
        cursor={eventsPage.nextCursor}
        series={series}
        canCreateEvent={canCreateSomewhere(ability, "create_event")}
        canCreateSeries={canCreateSomewhere(ability, "create_series")}
      />
    </div>
  );
}
