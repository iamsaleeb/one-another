import { prisma } from "@/lib/db";
import {
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { runnerIds } from "../reviewers";

const USERS = ["helper", "manager", "organiser", "team", "admin"];

beforeEach(async () => {
  await Promise.all(USERS.map((id) => makeUser(id)));
  await makeChurch("c1");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1", "o1");
  await makeEvent({
    id: "e1",
    churchId: "c1",
    organiserId: "o1",
    seriesId: "s1",
  });
  await prisma.grant.createMany({
    data: [
      { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
      { userId: "team", churchId: "c1", role: "CHURCH_TEAM" },
      { userId: "team", organiserId: "o1", role: "ORGANISER_TEAM" },
    ],
  });
});

const organiserAdmin = () =>
  prisma.grant.create({
    data: { userId: "organiser", organiserId: "o1", role: "ORGANISER_ADMIN" },
  });

const eventTeam = () =>
  prisma.grant.createMany({
    data: [
      { userId: "helper", eventId: "e1", role: "EVENT_HELPER" },
      { userId: "manager", seriesId: "s1", role: "SERIES_MANAGER" },
      // On both: told once.
      { userId: "manager", eventId: "e1", role: "EVENT_EDITOR" },
    ],
  });

const runners = async () => (await runnerIds(prisma, "e1")).sort();

describe("runnerIds", () => {
  it("Event and Series roles first", async () => {
    await eventTeam();

    expect(await runners()).toEqual(["helper", "manager"]);
  });

  it("falls back to Organiser admins", async () => {
    await organiserAdmin();

    expect(await runners()).toEqual(["organiser"]);
  });

  it("then Church admins", async () => {
    expect(await runners()).toEqual(["admin"]);
  });

  it("Church admins are not added when the Event has its own team", async () => {
    await organiserAdmin();
    await eventTeam();

    expect(await runners()).toEqual(["helper", "manager"]);
  });

  it("finds nobody for an Event that is gone", async () => {
    expect(await runnerIds(prisma, "nope")).toEqual([]);
  });
});
