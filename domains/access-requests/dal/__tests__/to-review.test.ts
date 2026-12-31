jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => ({
  prisma: {
    accessRequest: { findMany: jest.fn(), count: jest.fn() },
    notification: { findMany: jest.fn() },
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
import { grants, platformAdmin } from "@/domains/roles/testing";
import { askingKey } from "../../lib/asking-key";

// Which requests match is checked against real Postgres in
// to-review.db.test.ts: the in-memory fake cannot follow these relations.
const findMany = prisma.accessRequest.findMany as jest.Mock;
const count = prisma.accessRequest.count as jest.Mock;
const asked = prisma.notification.findMany as jest.Mock;

beforeEach(() => {
  findMany.mockReset().mockResolvedValue([]);
  count.mockReset().mockResolvedValue(0);
  asked.mockReset().mockResolvedValue([]);
});

// The levels a where asks about, by the relation each one filters on.
const levels = (where: { AND: Array<{ OR: object[] }> }) =>
  where.AND[1]!.OR.map((b) => Object.keys(b)[0]);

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
    expect(levels(where)).toEqual(["event", "series", "church", "organiser"]);
    // Never a request on an Event that no longer takes Helpers, or on a
    // removed Series.
    expect(where.AND[0]).toEqual({
      AND: [
        { OR: [{ eventId: null }, { event: expect.any(Object) }] },
        {
          OR: [
            { seriesId: null },
            { series: { removedAt: null, cancelledAt: null } },
          ],
        },
      ],
    });
  });

  it("sends only the levels some rule allows", async () => {
    // An empty branch inside the OR would make Prisma drop the others.
    const ability = buildAbility(
      grants({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] })
    );
    await getRequestsToReview("me", ability);
    const { where, orderBy } = findMany.mock.lastCall[0];
    // A Series manager reviews the Series and its sessions.
    expect(levels(where)).toEqual(["event", "series"]);
    // The longest waiting first, a page at a time.
    expect(orderBy).toEqual({ createdAt: "asc" });
    expect(findMany.mock.lastCall[0].take).toBe(10);
  });

  it("shows a platform admin just the askings they were notified of", async () => {
    const at = new Date("2026-12-01T10:00:00Z");
    asked.mockResolvedValue([
      { trigger: { key: askingKey({ id: "r1", updatedAt: at }) } },
      { trigger: { key: "not-an-asking" } },
    ]);
    await countRequestsToReview("me", buildAbility(platformAdmin()));
    expect(asked.mock.lastCall[0].where).toMatchObject({
      userId: "me",
      type: "ROLE_REQUEST_RECEIVED",
    });
    expect(count.mock.lastCall[0].where.AND[1]).toEqual({
      OR: [{ id: "r1", updatedAt: at }],
    });
  });

  it("asks nothing more of a platform admin never notified", async () => {
    expect(
      await countRequestsToReview("me", buildAbility(platformAdmin()))
    ).toBe(0);
    expect(count).not.toHaveBeenCalled();
  });

  it("asks the database nothing when no rule allows reviewing", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] })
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

  it("names an unnamed requester Someone", () => {
    expect(
      toRequestToReview({
        ...base,
        requester: { name: null, image: null },
        resourceType: "CHURCH",
        churchId: "c1",
        church: { name: "St. Mary" },
      })
    ).toMatchObject({ requester: { name: "Someone" } });
  });

  it("drops a row whose resource did not load", () => {
    expect(
      toRequestToReview({
        ...base,
        resourceType: "ORGANISER",
        organiserId: "o1",
      })
    ).toBeNull();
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
