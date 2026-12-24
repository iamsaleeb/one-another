import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { EventCard } from "@/domains/events/components/event-card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface EventsTabProps {
  events: ChurchWithDetails["events"];
  churchName: string;
  canCreate: boolean;
  isFollowing: boolean;
}

export function EventsTab({
  events,
  churchName,
  canCreate,
  isFollowing,
}: EventsTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading>Upcoming Events</SectionHeading>

      {events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays />}
          title="No upcoming events"
          description={
            isFollowing || canCreate
              ? "New ones show here."
              : "Follow the church to hear about new ones."
          }
          action={
            canCreate && (
              <Button asChild>
                <Link href="/events/create">Create event</Link>
              </Button>
            )
          }
        />
      ) : (
        events.map((event) => (
          <EventCard key={event.id} event={{ ...event, churchName }} />
        ))
      )}
    </div>
  );
}
