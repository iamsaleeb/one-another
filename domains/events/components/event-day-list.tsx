"use client";

import { cn } from "@/lib/utils";
import type { EventCardItem } from "@/lib/types/pagination";
import { useTimeZone, useToday } from "@/hooks/use-visitor-time";
import { dayHeading, groupByDay } from "../lib/by-day";
import { EventCard } from "./event-card";

interface EventDayListProps {
  // In the order to show them: by start time.
  events: EventCardItem[];
  // "h3" where the list sits under a section's own heading.
  headingLevel?: "h2" | "h3";
  // Loads the first card's photo early, for a list at the top of its screen.
  priority?: boolean;
}

// Event cards under a heading for each day, on the visitor's calendar.
export function EventDayList({
  events,
  headingLevel: Heading = "h2",
  priority = false,
}: EventDayListProps) {
  const today = useToday();
  const days = groupByDay(events, useTimeZone(), today);

  return (
    <div className="flex flex-col gap-6">
      {days.map(({ day, events: dayEvents }) => {
        const { title, date } = dayHeading(day, today);
        return (
          <section key={day} className="flex flex-col gap-3">
            <Heading
              className={cn(
                "font-semibold",
                Heading === "h2" ? "text-base" : "text-sm"
              )}
            >
              {title}
              {date && (
                <span className="text-muted-foreground text-sm font-normal">
                  {" "}
                  {date}
                </span>
              )}
            </Heading>
            {dayEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                priority={priority && event === events[0]}
              />
            ))}
          </section>
        );
      })}
    </div>
  );
}
