import { EventListSkeleton } from "@/domains/events/components/event-card";

export default function SeriesListLoading() {
  return (
    <div className="px-4 py-2">
      <EventListSkeleton cards={3} />
    </div>
  );
}
