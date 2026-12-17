jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  return {
    prisma: {
      organiser: fakeTable([
        { id: "o1", churchId: "c1", memberships: [{ userId: "u1" }] },
        { id: "o2", churchId: "c1", memberships: [] },
        { id: "o3", churchId: "c2", memberships: [{ userId: "u2" }] },
      ]),
    },
  };
});
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { countMyOrganisers, getMyOrganisers } from "../mine";
import { grants, platformAdmin, signInAs } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe("My organiser teams", () => {
  it("a member sees the Organisers they belong to, whatever their role", async () => {
    signInAs(
      "u1",
      grants({
        organiser: [{ organiserId: "o1", role: "ORGANISER_EVENT_CREATOR" }],
      })
    );
    expect(ids(await getMyOrganisers("u1"))).toEqual(["o1"]);
    expect(await countMyOrganisers("u1")).toBe(1);
  });

  it("asks only for memberships when no rule reaches an Organiser", async () => {
    // Prisma renders a nested `{ OR: [] }` as `1=0 AND ...`, which would
    // drop the membership branch, so it must not be sent.
    signInAs(
      "u1",
      grants({
        organiser: [{ organiserId: "o1", role: "ORGANISER_EVENT_CREATOR" }],
      })
    );
    await countMyOrganisers("u1");
    expect(prisma.organiser.count).toHaveBeenLastCalledWith({
      where: { memberships: { some: { userId: "u1" } } },
    });
  });

  it("a Church admin sees every Organiser in their Church", async () => {
    signInAs(
      "u9",
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(ids(await getMyOrganisers("u9"))).toEqual(["o1", "o2"]);
  });

  it("a Church event manager sees none they don't belong to", async () => {
    signInAs(
      "u9",
      grants({ church: [{ churchId: "c1", role: "EVENT_MANAGER" }] })
    );
    expect(await countMyOrganisers("u9")).toBe(0);
  });

  it("a platform admin sees them all", async () => {
    signInAs("u9", platformAdmin());
    expect(ids(await getMyOrganisers("u9"))).toEqual(["o1", "o2", "o3"]);
  });
});
