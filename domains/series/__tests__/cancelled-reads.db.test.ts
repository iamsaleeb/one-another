jest.mock("server-only", () => ({}));
jest.mock("next/cache", () => ({
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
  updateTag: jest.fn(),
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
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
import { definitionOf } from "@/domains/notifications/registry";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { requestAccess } from "@/domains/roles/access";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { getSeries, getSeriesById } from "../actions/data";
import { getManageableSeries } from "../dal/manageable";

// A cancelled Series (see GLOSSARY: Cancelled Series) leaves the public lists,
// but keeps its page and its place among what its runners manage. `s1` was
// cancelled; `s2` goes on.

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();
const admin = as("admin", {
  church: [{ churchId: "c1", role: "CHURCH_ADMIN" }],
}).ability;

beforeEach(async () => {
  for (const id of ["u1", "admin"]) await makeUser(id);
  await makeChurch("c1");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1", "o1", {
    cancelledAt: new Date(),
    cancellationReason: "No leader this term",
  });
  await makeSeries("s2", "c1", "o1");
});

it("is in no public list", async () => {
  expect(ids(await getSeries())).toEqual(["s2"]);
  expect(ids((await getChurchById("c1"))?.series ?? [])).toEqual(["s2"]);
  expect(ids((await getOrganiserById("o1"))?.series ?? [])).toEqual(["s2"]);

  const paths = (await sitemap()).map((p) => new URL(p.url).pathname);
  expect(paths).toContain("/series/s2");
  expect(paths).not.toContain("/series/s1");
});

it("keeps its page and its place in the Manage list", async () => {
  expect(await getSeriesById("s1")).toMatchObject({
    cancelledAt: expect.any(Date),
    cancellationReason: "No leader this term",
  });
  expect(ids(await getManageableSeries(admin))).toEqual(["s1", "s2"]);
});

it("takes no requests to help, and those pending wait on nobody", async () => {
  for (const seriesId of ["s1", "s2"])
    await prisma.accessRequest.create({
      data: {
        id: `r-${seriesId}`,
        requesterId: "u1",
        resourceType: "SERIES",
        seriesId,
      },
    });
  await prisma.grant.create({
    data: {
      userId: "admin",
      role: "CHURCH_ADMIN",
      churchId: "c1",
    },
  });
  const waitingOn = (requestId: string) =>
    definitionOf("NUDGE_REQUESTS_WAITING").recipients(prisma, {
      key: requestId,
      data: { requestId },
      fireAt: new Date(),
    });

  expect(ids(await getRequestsToReview("admin", admin))).toEqual(["r-s2"]);
  expect(await waitingOn("r-s1")).toEqual([]);
  expect(await waitingOn("r-s2")).toEqual(["admin"]);

  await makeUser("u2");
  expect(
    await requestAccess({ type: "SERIES", id: "s1" }, undefined, as("u2"))
  ).toEqual({ error: "This series has been cancelled." });
});

it("a Series' page counts every session ever published", async () => {
  await makeEvent({
    id: "draft",
    churchId: "c1",
    seriesId: "s2",
    isDraft: true,
  });
  expect((await getSeriesById("s2"))?._count.events).toBe(0);

  await makeEvent({ id: "e1", churchId: "c1", seriesId: "s2" });
  await makeEvent({
    id: "e2",
    churchId: "c1",
    seriesId: "s2",
    removedAt: new Date(),
  });
  expect((await getSeriesById("s2"))?._count.events).toBe(2);
});

it("the database refuses to delete a Series that still has Events", async () => {
  await makeEvent({ id: "e1", churchId: "c1", seriesId: "s2" });

  await expect(
    prisma.series.delete({ where: { id: "s2" } })
  ).rejects.toMatchObject({ code: "P2003" });
});
