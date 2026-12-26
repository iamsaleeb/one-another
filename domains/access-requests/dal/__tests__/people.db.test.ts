jest.mock("server-only", () => ({}));

import { prisma } from "@/lib/db";
import { grantRow, type AccessResource } from "@/domains/roles/lib/roles";
import {
  makeChurch,
  makeEvent,
  makeOrganiser,
  makeSeries,
  makeUser,
} from "@/test/db/factories";
import { getPeople } from "../people";

const C1 = { type: "CHURCH", id: "c1" } as const;
const E1 = { type: "EVENT", id: "e1" } as const;

const give = (
  resource: AccessResource,
  userId: string,
  role: Parameters<typeof grantRow>[2]
) => prisma.grant.create({ data: grantRow(resource, userId, role) });

const listed = async (resource: AccessResource) =>
  (await getPeople(resource)).map((p) => [p.userId, p.role]);

beforeEach(async () => {
  for (const id of ["u1", "u2", "u3"]) await makeUser(id);
  await makeChurch("c1");
  await makeOrganiser("o1", "c1");
  await makeSeries("s1", "c1", "o1");
  await makeEvent({ id: "e1", churchId: "c1", isDraft: false });
});

describe("getPeople", () => {
  it("lists everyone with a role given directly, highest first", async () => {
    await give(E1, "u1", "EVENT_HELPER");
    await give(E1, "u2", "EVENT_MANAGER");
    await give(E1, "u3", "EVENT_EDITOR");
    expect(await listed(E1)).toEqual([
      ["u2", "EVENT_MANAGER"],
      ["u3", "EVENT_EDITOR"],
      ["u1", "EVENT_HELPER"],
    ]);
  });

  it("lists only roles on that very resource, at every level", async () => {
    await give(C1, "u1", "CHURCH_ADMIN");
    await give({ type: "ORGANISER", id: "o1" }, "u2", "ORGANISER_TEAM");
    await give({ type: "SERIES", id: "s1" }, "u3", "SERIES_EDITOR");
    expect(await listed(C1)).toEqual([["u1", "CHURCH_ADMIN"]]);
    expect(await listed({ type: "ORGANISER", id: "o1" })).toEqual([
      ["u2", "ORGANISER_TEAM"],
    ]);
    expect(await listed({ type: "SERIES", id: "s1" })).toEqual([
      ["u3", "SERIES_EDITOR"],
    ]);
    expect(await listed(E1)).toEqual([]);
  });

  it("points to the request only when it gave the role they hold", async () => {
    await give(C1, "u1", "CHURCH_TEAM");
    await give(C1, "u2", "CHURCH_ADMIN");
    await give(C1, "u3", "CHURCH_TEAM");
    const approved = {
      resourceType: "CHURCH",
      churchId: "c1",
      status: "APPROVED",
      grantedRole: "CHURCH_TEAM",
    } as const;
    await prisma.accessRequest.createMany({
      data: [
        { id: "r1", requesterId: "u1", ...approved },
        // Promoted since.
        { id: "r2", requesterId: "u2", ...approved },
        { id: "r3", requesterId: "u3", ...approved, status: "REVOKED" },
      ],
    });
    const people = await getPeople(C1);
    expect(
      Object.fromEntries(people.map((p) => [p.userId, p.requestId]))
    ).toEqual({ u1: "r1", u2: null, u3: null });
  });
});
