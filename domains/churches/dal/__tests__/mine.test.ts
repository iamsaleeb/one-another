jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  return {
    prisma: { church: fakeTable([{ id: "c1" }, { id: "c2" }]) },
  };
});

import { getMyChurches } from "../mine";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, platformAdmin } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe("My Churches", () => {
  it("a Church admin sees only the Churches they run", async () => {
    const admin = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(ids(await getMyChurches(admin))).toEqual(["c1"]);
  });

  it("someone on a Church Team sees none: they don't choose its people", async () => {
    const team = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] })
    );
    expect(await getMyChurches(team)).toEqual([]);
  });

  it("a platform admin sees them all", async () => {
    expect(ids(await getMyChurches(buildAbility(platformAdmin())))).toEqual([
      "c1",
      "c2",
    ]);
  });
});
