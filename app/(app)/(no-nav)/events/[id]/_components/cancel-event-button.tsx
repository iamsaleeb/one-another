"use client";

import { CancelButton } from "@/components/cancel-button";
import { cancelEventAction } from "@/domains/events/actions/crud";

export function CancelEventButton({ eventId }: { eventId: string }) {
  return (
    <CancelButton
      what="event"
      description="The event will remain visible but marked as cancelled. Please provide a reason for attendees."
      action={cancelEventAction.bind(null, eventId)}
    />
  );
}
