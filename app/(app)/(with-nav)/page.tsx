import { cookies } from "next/headers";
import { auth } from "@/auth";
import { PageHeader } from "@/components/page-header";
import { searchEventsAndChurches } from "@/domains/profile/actions/data";
import { HomeFeed } from "@/domains/events/components/home-feed";
import { searchParamsSchema } from "@/lib/validations/search";
import { TIME_ZONE_COOKIE } from "@/lib/search-range";
import { SearchResults } from "./_components/search-results";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParamsSchema
    .catch({ type: "all", following: false })
    .parse(await searchParams);
  const { q, type, when, category } = params;
  const query = q?.trim() ?? "";
  const searching = !!(query || when || category);

  const userId = (await auth())?.user?.id ?? null;
  // Following is for signed-in users only.
  const following = !!userId && params.following;

  // Nothing searched for: the feed fetches its own list, near the user by
  // default, so nothing is loaded here that might not be shown.
  if (!searching) {
    return (
      <div className="flex flex-col">
        <PageHeader title="Home" />
        <div className="px-4 py-2">
          <HomeFeed
            params={{ ...params, following }}
            isAuthenticated={!!userId}
          />
        </div>
      </div>
    );
  }

  // "Today" and "This Weekend" are the searcher's days (see SearchBar).
  const timeZone = when
    ? (await cookies()).get(TIME_ZONE_COOKIE)?.value
    : undefined;
  const { events, churches } = await searchEventsAndChurches({
    query,
    type,
    when,
    category: category ?? "",
    timeZone,
    followerId: following ? userId : null,
  });

  return (
    <div className="flex flex-col">
      <PageHeader title="Results" />
      <div className="px-4 py-2">
        <SearchResults
          params={{ ...params, following }}
          isAuthenticated={!!userId}
          events={events}
          churches={churches}
        />
      </div>
    </div>
  );
}
