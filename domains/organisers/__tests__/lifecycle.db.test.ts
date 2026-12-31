// The Organiser lifecycle against a real database: creating, editing and
// deleting an Organiser, who may, and what deleting does to what it hosts.
jest.mock("next/cache", () => ({ updateTag: jest.fn() }));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import { loadGrants } from "@/domains/roles/lib/grants";
import { buildAbility, eventSubject } from "@/domains/roles/lib/ability";
import { cancelSeries } from "@/domains/series/lifecycle";
import { createOrganiser, deleteOrganiser, saveOrganiser } from "../lifecycle";
import {
  as,
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";

const staleTags = () => (updateTag as jest.Mock).mock.calls.map((c) => c[0]);

const admin = () =>
  as("admin", { church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });
const organiserManager = () =>
  as("u1", { organiser: [{ organiserId: "o1", role: "ORGANISER_ADMIN" }] });

const profile = { name: "Youth", description: "High-schoolers" };

beforeEach(async () => {
  jest.clearAllMocks();
  await makeChurch("c1");
  await makeChurch("c2");
  await makeUser("admin");
  await makeUser("u1");
  await makeOrganiser("o1", "c1");
});

describe("creating an Organiser", () => {
  it("is open to the Church's admins", async () => {
    const result = await createOrganiser(
      { ...profile, churchId: "c1" },
      admin()
    );
    expect(result).toEqual({ id: expect.any(String) });
    expect(staleTags()).toEqual(
      expect.arrayContaining(["organisers", "church-c1"])
    );
  });

  it("is refused to the Church team and to another Church's admin", async () => {
    const manager = as("u1", {
      church: [{ churchId: "c1", role: "CHURCH_TEAM" }],
    });
    expect(
      await createOrganiser({ ...profile, churchId: "c1" }, manager)
    ).toEqual({ error: "Unauthorised." });
    expect(
      await createOrganiser({ ...profile, churchId: "c2" }, admin())
    ).toEqual({ error: "Unauthorised." });
  });

  it("refuses a name the Church already uses", async () => {
    expect(
      await createOrganiser(
        { ...profile, name: "Organiser o1", churchId: "c1" },
        admin()
      )
    ).toEqual({ fieldErrors: { name: [expect.any(String)] } });
  });
});

describe("editing an Organiser", () => {
  it("is open to its manager", async () => {
    expect(await saveOrganiser("o1", profile, organiserManager())).toEqual({});
    expect(
      await prisma.organiser.findUniqueOrThrow({ where: { id: "o1" } })
    ).toEqual(expect.objectContaining({ name: "Youth", churchId: "c1" }));
    expect(staleTags()).toEqual(expect.arrayContaining(["organiser-o1"]));
  });

  it("is refused to its team", async () => {
    const creator = as("u1", {
      organiser: [{ organiserId: "o1", role: "ORGANISER_TEAM" }],
    });
    expect(await saveOrganiser("o1", profile, creator)).toEqual({
      error: "Unauthorised.",
    });
  });

  it("tells a missing Organiser apart from a forbidden one", async () => {
    expect(await saveOrganiser("nope", profile, admin())).toEqual({
      error: "Organiser not found.",
    });
  });

  it("refuses a name the Church already uses", async () => {
    await makeOrganiser("o2", "c1");
    expect(
      await saveOrganiser("o2", { ...profile, name: "Organiser o1" }, admin())
    ).toEqual({ fieldErrors: { name: [expect.any(String)] } });
  });
});

describe("deleting an Organiser", () => {
  beforeEach(async () => {
    await makeSeries("s1", "c1", "o1");
    await makeEvent({
      id: "e1",
      churchId: "c1",
      organiserId: "o1",
      seriesId: "s1",
    });
    await makeEvent({
      id: "e2",
      churchId: "c1",
      organiserId: "o1",
      isDraft: false,
    });
    await prisma.grant.create({
      data: { userId: "u1", organiserId: "o1", role: "ORGANISER_ADMIN" },
    });
  });

  it("hands its Events and Series back to the Church", async () => {
    expect(await deleteOrganiser("o1", admin())).toEqual({ churchId: "c1" });

    expect(await prisma.organiser.count()).toBe(0);
    expect(await prisma.event.findMany({ orderBy: { id: "asc" } })).toEqual([
      expect.objectContaining({ id: "e1", churchId: "c1", organiserId: null }),
      expect.objectContaining({ id: "e2", churchId: "c1", organiserId: null }),
    ]);
    expect(
      await prisma.series.findUniqueOrThrow({ where: { id: "s1" } })
    ).toEqual(expect.objectContaining({ churchId: "c1", organiserId: null }));
  });

  it("takes its Grants, so its former manager loses its Events", async () => {
    await deleteOrganiser("o1", admin());

    expect(await prisma.grant.count()).toBe(0);
    const ability = buildAbility(await loadGrants("u1"));
    const e2 = await prisma.event.findUniqueOrThrow({ where: { id: "e2" } });
    expect(ability.can("update", eventSubject(e2))).toBe(false);
  });

  it("makes its Events', Series' and Church's pages stale", async () => {
    await deleteOrganiser("o1", admin());

    expect(staleTags()).toEqual(
      expect.arrayContaining([
        "event-e1",
        "event-e2",
        "series-s1",
        "organiser-o1",
        "church-c1",
      ])
    );
  });

  it("is refused to its own manager", async () => {
    expect(await deleteOrganiser("o1", organiserManager())).toEqual({
      error: "Unauthorised.",
    });
    expect(await prisma.organiser.count()).toBe(1);
  });
});

it("is deleted while one of its Series is cancelled", async () => {
  // Each would wait for the other for ever if they locked in different orders.
  for (let i = 0; i < 20; i++) {
    const [organiser, series] = [`race${i}`, `rs${i}`];
    await makeOrganiser(organiser, "c1");
    await makeSeries(series, "c1", organiser);
    for (let n = 0; n < 5; n++)
      await makeEvent({
        id: `${series}-${n}`,
        churchId: "c1",
        organiserId: organiser,
        seriesId: series,
        datetime: new Date("2035-06-01T10:00:00.000Z"),
        endDatetime: new Date("2035-06-01T12:00:00.000Z"),
      });

    expect(
      await Promise.all([
        deleteOrganiser(organiser, admin()),
        cancelSeries(series, "No leader", admin()),
      ])
    ).toEqual([{ churchId: "c1" }, {}]);
  }
});
