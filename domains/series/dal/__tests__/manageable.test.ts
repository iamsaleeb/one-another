jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  return {
    prisma: {
      series: fakeTable([
        { id: "s1", churchId: "c1" },
        { id: "s2", churchId: "c1" },
        { id: "s3", churchId: "c2" },
      ]),
    },
  };
});

import { countManageableSeries, getManageableSeries } from "../manageable";
import { buildAbility } from "@/domains/roles/lib/ability";
import { grants, platformAdmin } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe("Series the user may edit", () => {
  it("a Church manager edits every Series in their Church", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c1", role: "CHURCH_EVENT_MANAGER" }] })
    );
    expect(ids(await getManageableSeries(ability))).toEqual(["s1", "s2"]);
    expect(await countManageableSeries(ability)).toBe(2);
  });

  it("a Series manager edits just their Series", async () => {
    const ability = buildAbility(
      grants({ series: [{ seriesId: "s3", role: "SERIES_MANAGER" }] })
    );
    expect(ids(await getManageableSeries(ability))).toEqual(["s3"]);
  });

  it("an Event editor edits no Series", async () => {
    const ability = buildAbility(
      grants({ event: [{ eventId: "e2", role: "EVENT_EDITOR" }] })
    );
    expect(await getManageableSeries(ability)).toEqual([]);
    expect(await countManageableSeries(ability)).toBe(0);
  });

  it("a platform admin edits them all", async () => {
    expect(
      ids(await getManageableSeries(buildAbility(platformAdmin())))
    ).toEqual(["s1", "s2", "s3"]);
  });
});
