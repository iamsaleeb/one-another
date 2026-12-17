jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({
  prisma: {
    accessRequest: { findMany: jest.fn(), count: jest.fn() },
  },
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import {
  countRequestsToReview,
  getRequestsToReview,
  toRequestToReview,
} from "../to-review";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants } from "@/domains/roles/testing";

// Which requests match is checked against real Postgres in
// to-review.db.test.ts: the in-memory fake cannot follow these relations.
const findMany = prisma.accessRequest.findMany as jest.Mock;
const count = prisma.accessRequest.count as jest.Mock;

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([]);
  count.mockReset().mockResolvedValue(0);
});

describe("Access requests to review", () => {
  it("asks for pending requests on all four levels for a Church admin, not their own", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    await countRequestsToReview("me", ability);
    const { where } = count.mock.lastCall[0];
    expect(where).toMatchObject({
      status: "PENDING",
      requesterId: { not: "me" },
    });
    expect(where.OR.map((b: object) => Object.keys(b)[0])).toEqual([
      "event",
      "series",
      "church",
      "organiser",
    ]);
  });

  it("sends only the levels some rule allows", async () => {
    // An empty branch inside the OR would make Prisma drop the others.
    const ability = buildAbility(
      grants({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] })
    );
    await getRequestsToReview("me", ability);
    const { where, orderBy } = findMany.mock.lastCall[0];
    // A Series manager reviews the Series, not its sessions.
    expect(where.OR.map((b: object) => Object.keys(b)[0])).toEqual(["series"]);
    // The longest waiting first.
    expect(orderBy).toEqual({ createdAt: "asc" });
  });

  it("asks the database nothing when no rule allows reviewing", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "EVENT_CREATOR" }] })
    );
    expect(await getRequestsToReview("me", ability)).toEqual([]);
    expect(await countRequestsToReview("me", ability)).toBe(0);
    expect(findMany).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });
});

describe("toRequestToReview", () => {
  const base = {
    id: "r1",
    createdAt: new Date("2026-12-01T10:00:00Z"),
    requester: { name: "Mina", image: null },
    eventId: null,
    seriesId: null,
    churchId: null,
    organiserId: null,
    event: null,
    series: null,
    church: null,
    organiser: null,
  };

  it("links to the request's review screen and names the resource", () => {
    expect(
      toRequestToReview({
        ...base,
        resourceType: "SERIES",
        seriesId: "s1",
        series: { name: "Acts" },
      })
    ).toEqual({
      id: "r1",
      href: "/series/s1/helpers/r1",
      requester: { name: "Mina", image: null },
      resourceName: "Acts",
      createdAt: base.createdAt,
    });
  });

  it("names an Event by its title", () => {
    expect(
      toRequestToReview({
        ...base,
        resourceType: "EVENT",
        eventId: "e1",
        event: { title: "Session 1" },
      })
    ).toMatchObject({
      href: "/events/e1/helpers/r1",
      resourceName: "Session 1",
    });
  });
});
