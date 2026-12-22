jest.mock("server-only", () => ({}));
jest.mock("@/lib/db", () => {
  const { fakeTable } = jest.requireActual("@/domains/roles/testing");
  return {
    prisma: {
      church: fakeTable([
        { id: "c1", name: "Alpha" },
        { id: "c2", name: "Beta" },
        { id: "c3", name: "Empty church" },
      ]),
      organiser: fakeTable([
        { id: "o1", name: "Youth", churchId: "c1" },
        { id: "o2", name: "Choir", churchId: "c1" },
        { id: "o3", name: "Youth", churchId: "c2" },
      ]),
    },
  };
});
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { buildAbility } from "../ability";
import { getChurchTargets, getHostTargets } from "../scopes";
import { grants, platformAdmin, signInAs } from "@/domains/roles/testing";

const ids = (rows: Array<{ id: string }>) => rows.map((r) => r.id).sort();

describe("getChurchTargets", () => {
  it("platform admin sees every Church, including ones with no Events", async () => {
    signInAs("u1", platformAdmin());
    expect(ids(await getChurchTargets("create_event"))).toEqual([
      "c1",
      "c2",
      "c3",
    ]);
  });

  it("Church TEAM may place Events and Series, but not choose people", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c1", role: "CHURCH_TEAM" }] })
    );
    expect(ids(await getChurchTargets("create_event"))).toEqual(["c1"]);
    expect(ids(await getChurchTargets("create_series"))).toEqual(["c1"]);
    expect(await getChurchTargets("manage_people")).toEqual([]);
  });

  it("Church ADMIN may place Events and Series", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c2", role: "CHURCH_ADMIN" }] })
    );
    expect(ids(await getChurchTargets("create_event"))).toEqual(["c2"]);
    expect(ids(await getChurchTargets("create_series"))).toEqual(["c2"]);
  });

  it("Series-only staff has no standalone Church target", async () => {
    signInAs(
      "u1",
      grants({ series: [{ seriesId: "s1", role: "SERIES_MANAGER" }] })
    );
    expect(await getChurchTargets("create_event")).toEqual([]);
  });

  it("guest gets nothing (empty CASL condition)", async () => {
    signInAs(null);
    expect(await getChurchTargets("create_event")).toEqual([]);
  });

  it("uses a passed Ability without touching the session", async () => {
    const ability = buildAbility(
      grants({ church: [{ churchId: "c3", role: "CHURCH_ADMIN" }] })
    );
    expect(ids(await getChurchTargets("create_series", ability))).toEqual([
      "c3",
    ]);
  });
});

describe("getHostTargets", () => {
  it("a Church admin may host as the Church or under any of its Organisers", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    expect(await getHostTargets("create_event")).toEqual([
      {
        id: "c1",
        name: "Alpha",
        hostsDirectly: true,
        organisers: [
          { id: "o1", name: "Youth", mine: false },
          { id: "o2", name: "Choir", mine: false },
        ],
      },
    ]);
  });

  it("marks the Organisers the user holds a Grant on itself", async () => {
    signInAs(
      "u1",
      grants({
        church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
        organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }],
      })
    );
    // The Church team hosts as the Church only, not under other Organisers.
    expect(await getHostTargets("create_event")).toEqual([
      {
        id: "c1",
        name: "Alpha",
        hostsDirectly: true,
        organisers: [{ id: "o1", name: "Youth", mine: true }],
      },
    ]);
  });

  it("an Organiser's team finds its Church, but can't host as it", async () => {
    signInAs(
      "u1",
      grants({
        organiser: [{ organiserId: "o3", role: "ORGANISER_TEAM" }],
      })
    );
    expect(await getHostTargets("create_event")).toEqual([
      {
        id: "c2",
        name: "Beta",
        hostsDirectly: false,
        organisers: [{ id: "o3", name: "Youth", mine: true }],
      },
    ]);
    // Its Series too.
    expect(await getHostTargets("create_series")).toEqual(
      await getHostTargets("create_event")
    );
  });

  it("a small Church with no Organisers offers only itself", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c3", role: "CHURCH_TEAM" }] })
    );
    expect(await getHostTargets("create_event")).toEqual([
      { id: "c3", name: "Empty church", hostsDirectly: true, organisers: [] },
    ]);
  });
});
