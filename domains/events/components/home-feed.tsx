"use client";

import { useCallback, useState } from "react";
import { FilterBar } from "@/components/filter-bar";
import { SearchFilters } from "@/components/search-filters";
import type { SearchParams } from "@/lib/validations/search";
import { nearbyEventsAction } from "@/domains/locations/actions/nearby";
import {
  LocationFilter,
  NearPick,
} from "@/domains/locations/components/location-filter";
import { NearError } from "@/domains/locations/components/near-error";
import {
  useNear,
  type NearQuery,
} from "@/domains/locations/components/use-near";
import {
  loadMoreAllEventsAction,
  loadMoreFollowedEventsAction,
} from "../actions/pagination";
import { EventCardSkeleton } from "./event-card";
import { InfiniteEventList } from "./infinite-event-list";
import { LazyEventList } from "./lazy-event-list";

// Home with nothing searched for: the Events near the user, soonest first,
// or anywhere if they chose so. Only the list shown is fetched. Saved Events
// are listed in My Events, not here.
export function HomeFeed({
  params,
  isAuthenticated,
}: {
  params: SearchParams;
  isAuthenticated: boolean;
}) {
  const following = isAuthenticated && params.following;
  const firstPage = useCallback(
    (query: NearQuery) => nearbyEventsAction(query, null, following),
    [following]
  );
  const { state, reach, setReach, measureFrom, retry } = useNear(firstPage);
  const [choosing, setChoosing] = useState(false);

  return (
    <div className="flex flex-col gap-5">
      <FilterBar>
        <LocationFilter
          state={state}
          reach={reach}
          onReachChange={setReach}
          onMeasureFrom={measureFrom}
          open={choosing}
          onOpenChange={setChoosing}
        />
        <SearchFilters params={params} isAuthenticated={isAuthenticated} />
      </FilterBar>

      {state.status === "loading" && <EventCardSkeleton />}
      {state.status === "error" && <NearError onRetry={retry} />}
      {state.status === "pick" && (
        <NearPick
          what="events"
          onChoose={() => setChoosing(true)}
          onAnywhere={() => setReach("anywhere")}
        />
      )}
      {state.status === "anywhere" && (
        <LazyEventList
          loadMore={
            following ? loadMoreFollowedEventsAction : loadMoreAllEventsAction
          }
          emptyMessage={
            following
              ? "No upcoming events from churches you follow"
              : "No upcoming events"
          }
        />
      )}
      {state.status === "ready" && (
        <InfiniteEventList
          // A new search starts a new list.
          key={JSON.stringify([state.query, following])}
          initialItems={state.result.items}
          initialCursor={state.result.nextCursor}
          loadMore={async (cursor) =>
            (await nearbyEventsAction(
              // The server worked out the Church once; later pages stay there.
              state.church
                ? { ...state.query, origin: { churchId: state.church.id } }
                : state.query,
              cursor,
              following
            )) ?? { items: [], nextCursor: null }
          }
          emptyMessage={
            following
              ? `No upcoming events from churches you follow within ${reach} km`
              : `No upcoming events within ${reach} km`
          }
        />
      )}
    </div>
  );
}
