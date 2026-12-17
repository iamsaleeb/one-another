import { PageHeader } from "@/components/page-header";
import { ManageEventsTabsSkeleton } from "./_components/manage-events-tabs";

export default function ManageEventsLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My Events & Series" />
      <ManageEventsTabsSkeleton />
    </div>
  );
}
