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

import { prisma } from "@/lib/db";
import { countMyOrganisers, getMyOrganisers } from "../mine";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, platformAdmin } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();
const youthHelper = buildAbility(
  grants({
    organiser: [{ organiserId: "o1", role: "ORGANISER_EVENT_CREATOR" }],
  })
);

describe("My Organisers", () => {
  it("a member sees the Organisers they belong to, whatever their role", async () => {
    expect(ids(await getMyOrganisers("u1", youthHelper))).toEqual(["o1"]);
    expect(await countMyOrganisers("u1", youthHelper)).toBe(1);
  });

  it("asks only for memberships when no rule reaches an Organiser", async () => {
    // Prisma renders a nested `{ OR: [] }` as `1=0 AND ...`, which would
    // drop the membership branch, so it must not be sent.
    await countMyOrganisers("u1", youthHelper);
    expect(prisma.organiser.count).toHaveBeenLastCalledWith({
      where: { memberships: { some: { userId: "u1" } } },
    });
  });

  it("a Church admin sees every Organiser in their Church", async () => {
    const admin = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(ids(await getMyOrganisers("u9", admin))).toEqual(["o1", "o2"]);
  });

  it("a Church event manager sees none they don't belong to", async () => {
    const manager = buildAbility(
      grants({ church: [{ churchId: "c1", role: "EVENT_MANAGER" }] })
    );
    expect(await countMyOrganisers("u9", manager)).toBe(0);
  });

  it("a platform admin sees them all", async () => {
    expect(
      ids(await getMyOrganisers("u9", buildAbility(platformAdmin())))
    ).toEqual(["o1", "o2", "o3"]);
  });
});
