import type { EventCardProps } from "@/domains/events/components/event-card";

type CardEvent = EventCardProps["event"];

// Only what an Event card shows. A Server Component passes Events to
// EventDayList through this, so the rest of each row (its description, its
// Category details) is not sent to the browser.
export function cardFields(event: CardEvent): CardEvent {
  return {
    id: event.id,
    datetime: event.datetime,
    endDatetime: event.endDatetime,
    title: event.title,
    churchName: event.churchName,
    organiser: event.organiser,
    category: event.category,
    cancelledAt: event.cancelledAt,
    isDraft: event.isDraft,
    photoUrl: event.photoUrl,
    isRegistered: event.isRegistered,
  };
}
