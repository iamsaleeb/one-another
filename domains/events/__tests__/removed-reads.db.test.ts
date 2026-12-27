jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
}));
jest.mock("next/server", () => ({ connection: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import sitemap from "@/app/sitemap";
import { getRequestsToReview } from "@/domains/access-requests/dal/to-review";
import { getChurchById } from "@/domains/churches/actions/data";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { searchEventsAndChurches } from "@/domains/profile/actions/data";
import { getSeries, getSeriesById } from "@/domains/series/actions/data";
import {
  countManageableSeries,
  getManageableSeries,
} from "@/domains/series/dal/manageable";
import {
  as,
  attend,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import {
  getFollowedChurchEventsPaged,
  getMyEventsPaged,
  getMyRegistrationsPaged,
  getOtherChurchEventsPaged,
} from "../actions/data";
import {
  countManageableEvents,
  getManageableEventsPaged,
} from "../dal/manageable";

// Removed content (see GLOSSARY: Removed) is in no list anyone reads. `gone`
// was removed; `session` is in `s1`, which was; `plain` and `s2` stay.

const removedAt = new Date("2029-01-01T00:00:00.000Z");
const upcoming = {
  churchId: "c1",
  organiserId: "o1",
  isDraft: false,
  datetime: new Date("2030-06-01T10:00:00.000Z"),
  endDatetime: new Date("2030-06-01T12:00:00.000Z"),
};
const platformAdmin = as("root", { isPlatformAdmin: true }).ability;
const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

beforeEach(async () => {
  for (const id of ["u1", "u2", "admin"]) await makeUser(id);
  await makeChurch("c1");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1", "o1");
  await makeSeries("s2", "c1", "o1");
  await prisma.series.update({ where: { id: "s1" }, data: { removedAt } });
  await makeEvent({ id: "plain", ...upcoming });
  await makeEvent({ id: "gone", ...upcoming, removedAt });
  await makeEvent({ id: "session", ...upcoming, seriesId: "s1" });
  for (const id of ["plain", "gone", "session"]) await attend(id, "u1");
  await prisma.churchFollower.create({
    data: { churchId: "c1", userId: "u2" },
  });
});

it.each([
  ["a guest's list", () => getOtherChurchEventsPaged(null, null)],
  ["other Churches' Events", () => getOtherChurchEventsPaged("u1", null)],
  ["followed Churches' Events", () => getFollowedChurchEventsPaged("u2", null)],
  ["my Events", () => getMyEventsPaged("u1", null)],
  ["my registrations", () => getMyRegistrationsPaged("u1", null)],
  ["the Manage list", () => getManageableEventsPaged(null, platformAdmin)],
])("%s has only the Event that stays", async (_label, load) => {
  expect(ids((await load()).items)).toEqual(["plain"]);
});

it("search finds only the Event that stays", async () => {
  const { events } = await searchEventsAndChurches({ query: "Event" });
  expect(ids(events)).toEqual(["plain"]);
});

it("a Church's and an Organiser's pages leave out what was removed", async () => {
  const church = await getChurchById("c1");
  const organiser = await getOrganiserById("o1");
  for (const page of [church, organiser]) {
    expect(ids(page?.events ?? [])).toEqual(["plain"]);
    expect(ids(page?.series ?? [])).toEqual(["s2"]);
  }
});

it("Series lists leave out a removed Series, and its page no session", async () => {
  expect(ids(await getSeries())).toEqual(["s2"]);
  expect(ids(await getManageableSeries(platformAdmin))).toEqual(["s2"]);
  expect((await getSeriesById("s1"))?.events).toEqual([]);
});

it("the Manage counts agree with the lists", async () => {
  expect(await countManageableEvents(platformAdmin)).toBe(1);
  expect(await countManageableSeries(platformAdmin)).toBe(1);
});

it("the sitemap leaves out what was removed", async () => {
  const paths = (await sitemap()).map((p) => new URL(p.url).pathname);
  expect(paths).toEqual(
    expect.arrayContaining(["/events/plain", "/series/s2"])
  );
  for (const gone of ["/events/gone", "/events/session", "/series/s1"])
    expect(paths).not.toContain(gone);
});

it("requests on removed content wait on nobody", async () => {
  const ask = (id: string, data: { eventId: string } | { seriesId: string }) =>
    prisma.accessRequest.create({
      data: {
        id,
        requesterId: "u1",
        resourceType: "eventId" in data ? "EVENT" : "SERIES",
        ...data,
      },
    });
  await ask("r-plain", { eventId: "plain" });
  await ask("r-gone", { eventId: "gone" });
  await ask("r-session", { eventId: "session" });
  await ask("r-s1", { seriesId: "s1" });
  await ask("r-s2", { seriesId: "s2" });

  const { ability } = as("admin", {
    church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
  });
  expect(ids(await getRequestsToReview("admin", ability))).toEqual([
    "r-plain",
    "r-s2",
  ]);
});
