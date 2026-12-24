import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EventListSkeleton } from "@/domains/events/components/event-card";

export default function HomeLoading() {
  return (
    <div className="flex flex-col">
      <PageHeader title="Home" hideTitle />
      <div className="flex flex-col gap-3 px-4">
        <Skeleton variant="tabs" />
        <EventListSkeleton />
      </div>
    </div>
  );
}
