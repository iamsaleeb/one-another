import { CalendarDays } from "lucide-react";
import { EventDayList } from "@/domains/events/components/event-day-list";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface EventsTabProps {
  events: ChurchWithDetails["events"];
  churchName: string;
}

export function EventsTab({ events, churchName }: EventsTabProps) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">Upcoming Events</h2>

      {events.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarDays />
            </EmptyMedia>
            <EmptyTitle>No upcoming events</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <EventDayList
          headingLevel="h3"
          events={events.map((event) => ({ ...event, churchName }))}
        />
      )}
    </div>
  );
}
