"use client";

import { nearbyEventsAction } from "@/domains/locations/actions/nearby";
import { NearControls } from "@/domains/locations/components/near-controls";
import { NearError } from "@/domains/locations/components/near-error";
import { useNear } from "@/domains/locations/components/use-near";
import { EventCardSkeleton } from "./event-card";
import { InfiniteEventList } from "./infinite-event-list";

const firstPage = (query: Parameters<typeof nearbyEventsAction>[0]) =>
  nearbyEventsAction(query, null);

// The Events near the user, soonest first. Shown only once they ask for it,
// since it may ask for their location.
export function NearEvents() {
  const { state, radius, setRadius, measureFrom, retry } = useNear(firstPage);

  return (
    <div className="flex flex-col gap-5">
      <NearControls
        state={state}
        radius={radius}
        onRadiusChange={setRadius}
        onMeasureFrom={measureFrom}
      />
      {state.status === "loading" && <EventCardSkeleton />}
      {state.status === "error" && <NearError onRetry={retry} />}
      {state.status === "ready" && (
        <InfiniteEventList
          // A new search starts a new list.
          key={JSON.stringify(state.query)}
          initialItems={state.result.items}
          initialCursor={state.result.nextCursor}
          loadMore={async (cursor) =>
            (await nearbyEventsAction(
              // The server worked out the Church once; later pages stay there.
              state.church
                ? { ...state.query, origin: { churchId: state.church.id } }
                : state.query,
              cursor
            )) ?? { items: [], nextCursor: null }
          }
          emptyMessage={`No upcoming events within ${radius} km`}
        />
      )}
    </div>
  );
}
