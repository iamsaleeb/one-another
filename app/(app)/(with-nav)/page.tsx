import { Church, SearchX } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import { SectionHeading } from "@/components/section-heading";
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
import { WHEN_LABELS, TYPE_LABELS, type WhenFilter } from "@/lib/types/search";
import { searchParamsSchema } from "@/lib/validations/search";
import { categoryLabel } from "@/domains/events/categories";
import { HomeEventTabs } from "@/domains/events/components/home-event-tabs";
import { formatLocality } from "@/lib/address";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { TIME_ZONE_COOKIE } from "@/lib/search-range";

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
  const query = q?.trim() ?? "";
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
        hideTitle={!hasFilters}
        description={
          filterParts.length ? `Showing: ${filterParts.join(" · ")}` : undefined
        }
      />

      <div className="flex flex-col gap-6 px-4">
        {hasFilters ? (
          !hasResults ? (
            <EmptyState
              icon={<SearchX />}
              title="No results found"
              description="Try other words or fewer filters."
              action={
                <Button asChild variant="outline">
                  <Link href="/">Clear search</Link>
                </Button>
              }
            />
          ) : (
            <>
              {filteredEvents && filteredEvents.length > 0 && (
                <section className="flex flex-col gap-3">
                  <SectionHeading>
                    Events ({filteredEvents.length})
                  </SectionHeading>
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
                  <SectionHeading>
                    Churches ({filteredChurches.length})
                  </SectionHeading>
                  <ListCard>
                    {filteredChurches.map((church) => (
                      <LinkRow
                        key={church.id}
                        href={`/churches/${church.id}`}
                        icon={<Church />}
                        title={church.name}
                        description={
                          church.address
                            ? formatLocality(church.address)
                            : undefined
                        }
                      />
                    ))}
                  </ListCard>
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
