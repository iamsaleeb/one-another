jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  const upcoming = { isDraft: false, datetime: new Date(Date.now() + 864e5) };
  return {
    prisma: {
      church: fakeTable([
        { id: "c1", name: "St. Mary" },
        { id: "c2", name: "St. Mark" },
      ]),
      organiser: fakeTable([
        { id: "o1", churchId: "c1", grants: [{ userId: "u1" }] },
        { id: "o2", churchId: "c1", grants: [] },
      ]),
      event: fakeTable([
        {
          id: "e1",
          churchId: "c1",
          organiserId: "o1",
          seriesId: null,
          ...upcoming,
        },
        {
          id: "e2",
          churchId: "c2",
          organiserId: null,
          seriesId: null,
          ...upcoming,
        },
      ]),
      series: fakeTable([{ id: "s1", churchId: "c1", organiserId: "o1" }]),
    },
  };
});
jest.mock("@/domains/access-requests/dal/to-review", () => ({
  countRequestsToReview: jest.fn(),
}));
jest.mock("@/domains/moderation/dal/reports", () => ({
  countReportedTargets: jest.fn().mockResolvedValue(0),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { getManageHub, isEmptyHub, needsAttention } from "../hub";
import { countRequestsToReview } from "@/domains/access-requests/dal/to-review";
import { countReportedTargets } from "@/domains/moderation/dal/reports";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants } from "@/domains/roles/testing";

describe("Manage hub", () => {
  it("counts everything a Church admin runs", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(await getManageHub("u9", ability)).toEqual({
      churches: 1,
      organisers: 2,
      eventsAndSeries: 2,
      reports: null,
    });
  });

  it("counts an Organiser member's Organiser and what it hosts", async () => {
    const ability = buildAbility(
      grants({
        organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
      })
    );
    expect(await getManageHub("u1", ability)).toEqual({
      churches: 0,
      organisers: 1,
      eventsAndSeries: 2,
      reports: null,
    });
  });

  it("is empty for a creator who has made nothing yet", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c2", role: "CHURCH_TEAM" }] })
    );
    const hub = await getManageHub("u5", ability);
    expect(hub).toEqual({
      churches: 0,
      organisers: 0,
      eventsAndSeries: 0,
      reports: null,
    });
    expect(isEmptyHub(hub)).toBe(true);
  });

  it("is never empty for a platform admin, who reviews reports", async () => {
    (countReportedTargets as jest.Mock).mockResolvedValueOnce(3);
    const hub = await getManageHub(
      "root",
      buildAbility(grants({ isPlatformAdmin: true }))
    );
    expect(hub.reports).toBe(3);
    expect(
      isEmptyHub({ churches: 0, organisers: 0, eventsAndSeries: 0, reports: 0 })
    ).toBe(false);
  });

  it("is not empty once any row has something", () => {
    expect(
      isEmptyHub({
        churches: 0,
        organisers: 0,
        eventsAndSeries: 1,
        reports: null,
      })
    ).toBe(false);
  });
});

describe("needsAttention", () => {
  const count = countRequestsToReview as jest.Mock;
  const admin = buildAbility(
    grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
  );

  it("is true while any Access request waits on the user", async () => {
    count.mockResolvedValue(2);
    expect(await needsAttention("u9", admin)).toBe(true);
    count.mockResolvedValue(0);
    expect(await needsAttention("u9", admin)).toBe(false);
  });

  it("is true for a platform admin while a report waits", async () => {
    count.mockResolvedValue(0);
    (countReportedTargets as jest.Mock).mockResolvedValueOnce(1);
    const root = buildAbility(grants({ isPlatformAdmin: true }));
    expect(await needsAttention("root", root)).toBe(true);
    expect(await needsAttention("root", root)).toBe(false);
  });

  it("asks nothing for a user without a Grant", async () => {
    count.mockClear();
    expect(await needsAttention("u9", buildAbility(grants()))).toBe(false);
    expect(count).not.toHaveBeenCalled();
  });
});
