"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { MapPin, SearchX } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { FilterBar } from "@/components/filter-bar";
import { SearchFilters } from "@/components/search-filters";
import { formatLocality } from "@/lib/address";
import type { EventCardItem } from "@/lib/types/pagination";
import type { SearchParams } from "@/lib/validations/search";
import {
  EventCard,
  EventCardSkeleton,
} from "@/domains/events/components/event-card";
import { nearbyAddressesAction } from "@/domains/locations/actions/nearby";
import { formatDistance } from "@/domains/locations/lib/near";
import {
  LocationFilter,
  NearPick,
} from "@/domains/locations/components/location-filter";
import { NearError } from "@/domains/locations/components/near-error";
import { useNear } from "@/domains/locations/components/use-near";

export interface ResultEvent extends EventCardItem {
  addressId: string | null;
  atChurch: boolean;
  church: { name: string; addressId: string | null } | null;
}

export interface ResultChurch {
  id: string;
  name: string;
  addressId: string | null;
  address: { suburb: string | null; city: string } | null;
}

interface SearchResultsProps {
  params: SearchParams;
  isAuthenticated: boolean;
  events: ResultEvent[];
  churches: ResultChurch[];
}

// Where an Event is: its own address, else its Church's when held there.
function placeOf(event: ResultEvent): string | null {
  return (
    event.addressId ?? (event.atChurch ? event.church?.addressId : null) ?? null
  );
}

// What was found, kept to what is within reach and with how far it is.
export function SearchResults({
  params,
  isAuthenticated,
  events,
  churches,
}: SearchResultsProps) {
  // Where what was found is, so only those distances are asked for.
  const places = useMemo(
    () => [
      ...new Set(
        [...events.map(placeOf), ...churches.map((c) => c.addressId)].filter(
          (id): id is string => id !== null
        )
      ),
    ],
    [events, churches]
  );
  const search = useCallback(
    (query: Parameters<typeof nearbyAddressesAction>[0]) =>
      nearbyAddressesAction(query, places),
    [places]
  );
  const { state, reach, setReach, measureFrom, retry } = useNear(search);
  const [choosing, setChoosing] = useState(false);

  const metres = state.status === "ready" ? state.result.metres : null;
  const within = <T,>(
    list: T[],
    place: (item: T) => string | null
  ): Array<{ item: T; distance?: number }> =>
    list.flatMap((item) => {
      if (!metres) return [{ item }];
      const key = place(item);
      const distance = key ? metres[key] : undefined;
      return distance === undefined ? [] : [{ item, distance }];
    });
  const shownEvents = within(events, placeOf);
  const shownChurches = within(churches, (c) => c.addressId);
  const listing = state.status === "ready" || state.status === "anywhere";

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
          what="results"
          onChoose={() => setChoosing(true)}
          onAnywhere={() => setReach("anywhere")}
        />
      )}

      {listing && shownEvents.length === 0 && shownChurches.length === 0 && (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <SearchX />
            </EmptyMedia>
            <EmptyTitle>No results found</EmptyTitle>
            <EmptyDescription>
              {state.status === "ready"
                ? `Nothing within ${reach} km. Try looking further away.`
                : "Try adjusting your filters"}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {listing && shownEvents.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            Events{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({shownEvents.length})
            </span>
          </h2>
          {shownEvents.map(({ item: event, distance }, index) => (
            <EventCard
              key={event.id}
              priority={index === 0}
              event={{
                ...event,
                distance,
                churchName: event.church?.name ?? "",
              }}
            />
          ))}
        </section>
      )}

      {listing && shownChurches.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold">
            Churches{" "}
            <span className="text-muted-foreground text-sm font-normal">
              ({shownChurches.length})
            </span>
          </h2>
          {shownChurches.map(({ item: church, distance }) => (
            <Link key={church.id} href={`/churches/${church.id}`}>
              <Card className="py-0">
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex flex-col gap-1">
                    <p className="text-sm font-bold">{church.name}</p>
                    {church.address && (
                      <p className="text-muted-foreground flex items-center gap-1 text-xs">
                        <MapPin className="size-3" />
                        {[
                          formatLocality(church.address),
                          distance !== undefined && formatDistance(distance),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
