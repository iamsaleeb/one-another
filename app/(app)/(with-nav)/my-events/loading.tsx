import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EventListSkeleton } from "@/domains/events/components/event-card";

export default function MyEventsLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="My Events" />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton className="h-9 w-full rounded-lg" />
        <EventListSkeleton cards={3} />
      </div>
    </div>
  );
}
