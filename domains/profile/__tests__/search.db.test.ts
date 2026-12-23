jest.mock("next/cache", () => ({ cacheTag: jest.fn(), cacheLife: jest.fn() }));

import { SEARCH_LIMIT } from "@/lib/types/search";
import { makeChurch, makeEvent, makeOrganiser } from "@/test/db/factories";
import {
  searchEventsAndChurches as search,
  type SearchFilters,
} from "../actions/data";

const HOUR = 3_600_000;
const START = Date.parse("2030-06-01T10:00:00.000Z");

// A published Event, `hours` after the first.
function event(
  id: string,
  data: Partial<Parameters<typeof makeEvent>[0]> = {},
  hours = 0
) {
  return makeEvent({
    id,
    churchId: "c1",
    datetime: new Date(START + hours * HOUR),
    endDatetime: new Date(START + (hours + 1) * HOUR),
    ...data,
  });
}

async function eventIds(query: string, filters: Partial<SearchFilters> = {}) {
  return (await search({ query, ...filters })).events.map((e) => e.id);
}

async function churchIds(query: string) {
  return (await search({ query })).churches.map((c) => c.id);
}

beforeEach(async () => {
  await makeChurch("c1");
});

it("finds Events by title, location, Organiser and Category, soonest first", async () => {
  await makeOrganiser("o1", "c1", "Camp Crew");
  await event("title", { title: "Summer CAMP" }, 4);
  await event("category", { category: "CAMP" }, 3);
  await event("location", { location: "Campbelltown Hall" }, 2);
  await event("organiser", { organiserId: "o1" }, 1);
  await event("other", { title: "Prayer Night" });

  const found = ["organiser", "location", "category", "title"];
  expect(await eventIds("camp")).toEqual(found);
  expect((await search({ query: "camp" })).similar).toBeUndefined();
});

it("finds Churches by name and address, spelled right or nearly", async () => {
  await makeChurch("c2", {
    name: "Trinity",
    address: {
      create: {
        street: "12 Flora Street",
        suburb: "Sutherland",
        city: "Sydney",
        postcode: "2232",
      },
    },
  });

  const exact = ["trinity", "flora", "sutherl", "sydney", "2232"];
  const misspelled = ["trinitty", "florra", "suthrland", "sydneyy"];
  for (const query of [...exact, ...misspelled])
    expect(await churchIds(query)).toEqual(["c2"]);
});

describe("when nothing contains the text", () => {
  it("finds Events spelled like it, and marks them similar", async () => {
    await makeOrganiser("o1", "c1", "Christmas Crew");
    await event("title", { title: "Christmas Lunch" }, 3);
    await event("location", { location: "Christmas Hall" }, 2);
    await event("organiser", { organiserId: "o1" }, 1);
    await event("category", { category: "CHRISTMAS_CAROLS" });
    await event("other", { title: "Soccer" });

    const found = ["category", "organiser", "location", "title"];
    expect(await eventIds("chrismas")).toEqual(found);
    expect((await search({ query: "chrismas" })).similar).toBe(true);
  });

  it("only then: near misses stay out of exact results", async () => {
    await event("exact", { title: "Prayer Night" });
    await event("near", { title: "Praye Breakfast" });

    expect(await eventIds("prayer")).toEqual(["exact"]);
  });

  it("keeps to public, upcoming Events and the filters", async () => {
    const now = Date.now();
    await event("draft", { title: "Worship", isDraft: true });
    await event("ended", {
      title: "Worship",
      datetime: new Date(now - 2 * HOUR),
      endDatetime: new Date(now - HOUR),
    });
    await event("live", {
      title: "Worship",
      datetime: new Date(now),
      endDatetime: new Date(now + HOUR),
    });
    await event("camp", { title: "Worship", category: "CAMP" });

    expect(await eventIds("worshp")).toEqual(["live", "camp"]);
    expect(await eventIds("worshp", { category: "CAMP" })).toEqual(["camp"]);
    expect(await eventIds("worshp", { when: "today" })).toEqual(["live"]);
  });

  it("needs every longer word to look alike", async () => {
    await event("grace", { title: "Grace Church Picnic" });

    expect(await eventIds("graace picnc")).toEqual(["grace"]);
    expect(await eventIds("the graace")).toEqual(["grace"]);
    expect(await eventIds("hope churchh")).toEqual([]);
  });

  it.each([
    ["a different word", "youth", "South Side Picnic"],
    ["a number", "77002", "Hall 77001"],
  ])("does not take %s for a misspelling", async (_, query, title) => {
    await event("e1", { title });

    expect(await eventIds(query)).toEqual([]);
  });

  it("reads only the start of a very long text", async () => {
    await event("e1", { title: "Worship Night" });

    expect(await eventIds(`worshp ${" ".repeat(60)} unrelated`)).toEqual([
      "e1",
    ]);
  });
});

it("stops at SEARCH_LIMIT, soonest first", async () => {
  for (let i = 0; i <= SEARCH_LIMIT; i++)
    await event(`e${i}`, { title: "Worship Night" }, i);

  // Closer in spelling, but not shown, so they must not use up the limit.
  for (let i = 0; i < SEARCH_LIMIT; i++)
    await event(`draft${i}`, { title: "Worshp", isDraft: true });

  for (const query of ["worship", "worshp"]) {
    const found = await eventIds(query);
    expect(found).toHaveLength(SEARCH_LIMIT);
    expect(found).not.toContain(`e${SEARCH_LIMIT}`);
  }
});
