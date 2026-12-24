import { CalendarDays } from "lucide-react";
import { EventCard } from "@/domains/events/components/event-card";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface EventsTabProps {
  events: ChurchWithDetails["events"];
  churchName: string;
}

export function EventsTab({ events, churchName }: EventsTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading>Upcoming Events</SectionHeading>

      {events.length === 0 ? (
        <EmptyState icon={<CalendarDays />} title="No upcoming events" />
      ) : (
        events.map((event) => (
          <EventCard key={event.id} event={{ ...event, churchName }} />
        ))
      )}
    </div>
  );
}
