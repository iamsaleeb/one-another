import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { MapPin, SearchX } from "lucide-react";
import { EventCard } from "@/domains/events/components/event-card";
import { searchEventsAndChurches } from "@/domains/profile/actions/data";
import {
  getFollowedChurchEventsPaged,
  getOtherChurchEventsPaged,
} from "@/domains/events/actions/data";
import {
  loadMoreFollowedEventsAction,
  loadMoreOtherEventsAction,
} from "@/domains/events/actions/pagination";
import { PageHeader } from "@/components/page-header";
import {
  SEARCH_LIMIT,
  TYPE_LABELS,
  WHEN_LABELS,
  type WhenFilter,
} from "@/lib/types/search";
import { LIMITS } from "@/lib/validations/limits";
import { searchParamsSchema } from "@/lib/validations/search";
import { categoryLabel } from "@/domains/events/categories";
import { HomeEventTabs } from "@/domains/events/components/home-event-tabs";
import { formatLocality } from "@/lib/address";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { TIME_ZONE_COOKIE } from "@/lib/search-range";

// A full list may have been cut short, so it does not claim to be everything.
function resultCount(shown: number): string {
  return shown < SEARCH_LIMIT ? String(shown) : `first ${shown}`;
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    type?: string;
    when?: string;
    category?: string;
  }>;
}) {
  const { q, type, when, category } = searchParamsSchema
    .catch({ q: undefined, type: "all", when: undefined, category: undefined })
    .parse(await searchParams);
  // No title or location is longer, so more text could only slow the search.
  const query = q?.trim().slice(0, LIMITS.shortText) ?? "";
  const hasFilters = !!(query || type !== "all" || when || category);

  const userId = (await auth())?.user?.id ?? null;
  // "Today" and "This Weekend" are the searcher's days (see SearchBar).
  const timeZone = when
    ? (await cookies()).get(TIME_ZONE_COOKIE)?.value
    : undefined;

  const [searchResults, followedPage, otherPage] = await Promise.all([
    hasFilters
      ? searchEventsAndChurches({
          query,
          type,
          when: when as WhenFilter | undefined,
          category: category ?? "",
          timeZone,
        })
      : Promise.resolve(null),
    !hasFilters && userId
      ? getFollowedChurchEventsPaged(userId, null)
      : Promise.resolve({ items: [], nextCursor: null }),
    !hasFilters
      ? getOtherChurchEventsPaged(userId, null)
      : Promise.resolve({ items: [], nextCursor: null }),
  ]);

  const filteredEvents = searchResults?.events ?? null;
  const filteredChurches = searchResults?.churches ?? null;

  const hasResults =
    (filteredEvents?.length ?? 0) > 0 || (filteredChurches?.length ?? 0) > 0;

  const filterParts = [
    query ? `"${query}"` : null,
    category ? categoryLabel(category) : null,
    when ? WHEN_LABELS[when as WhenFilter] : null,
    type && type !== "all" ? TYPE_LABELS[type] : null,
  ].filter(Boolean);

  const defaultFilter = followedPage.items.length > 0 ? "followed" : "other";

  return (
    <div className="flex flex-col">
      <PageHeader
        title={hasFilters ? "Results" : "Home"}
        description={
          filterParts.length ? `Showing: ${filterParts.join(" · ")}` : undefined
        }
      />

      <div className="flex flex-col gap-6 px-4 py-2">
        {hasFilters ? (
          !hasResults ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchX />
                </EmptyMedia>
                <EmptyTitle>No results found</EmptyTitle>
                <EmptyDescription>Try adjusting your filters</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              {searchResults?.similar && (
                <p className="text-muted-foreground text-sm">
                  No exact matches. Showing similar results.
                </p>
              )}
              {filteredEvents && filteredEvents.length > 0 && (
                <section className="flex flex-col gap-3">
                  <h2 className="text-base font-semibold">
                    Events{" "}
                    <span className="text-muted-foreground text-sm font-normal">
                      ({resultCount(filteredEvents.length)})
                    </span>
                  </h2>
                  {filteredEvents.map((event, index) => (
                    <EventCard
                      key={event.id}
                      priority={index === 0}
                      event={{
                        ...event,
                        churchName: event.church?.name ?? "",
                      }}
                    />
                  ))}
                </section>
              )}

              {filteredChurches && filteredChurches.length > 0 && (
                <section className="flex flex-col gap-3">
                  <h2 className="text-base font-semibold">
                    Churches{" "}
                    <span className="text-muted-foreground text-sm font-normal">
                      ({resultCount(filteredChurches.length)})
                    </span>
                  </h2>
                  {filteredChurches.map((church) => (
                    <Link key={church.id} href={`/churches/${church.id}`}>
                      <Card className="py-0">
                        <CardContent className="flex items-center justify-between p-4">
                          <div className="flex flex-col gap-1">
                            <p className="text-sm font-bold">{church.name}</p>
                            {church.address && (
                              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                                <MapPin className="size-3" />
                                {formatLocality(church.address)}
                              </p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </section>
              )}
            </>
          )
        ) : (
          <HomeEventTabs
            defaultFilter={defaultFilter}
            followedPage={followedPage}
            otherPage={otherPage}
            isAuthenticated={!!userId}
            loadMoreFollowed={loadMoreFollowedEventsAction}
            loadMoreOther={loadMoreOtherEventsAction}
          />
        )}
      </div>
    </div>
  );
}
