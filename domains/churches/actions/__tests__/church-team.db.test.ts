jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { prisma } from "@/lib/db";
import { grants, signInAs } from "@/domains/roles/testing";
import { makeChurch, makeUser } from "@/test/db/factories";
import {
  addToChurchTeamAction,
  removeFromChurchTeamAction,
} from "../church-team";

const role = (userId: string) =>
  prisma.grant
    .findUnique({ where: { userId_churchId: { userId, churchId: "c1" } } })
    .then((r) => r?.role ?? null);

beforeEach(async () => {
  await makeUser("admin");
  await makeUser("u1");
  await makeChurch("c1");
  await prisma.grant.create({
    data: { userId: "admin", churchId: "c1", role: "CHURCH_ADMIN" },
  });
  signInAs(
    "admin",
    grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
  );
});

describe("addToChurchTeamAction", () => {
  it("puts the account with that email on the team", async () => {
    expect(
      await addToChurchTeamAction({
        churchId: "c1",
        email: " U1@test.local ",
      })
    ).toEqual({ success: "Added to the team." });
    expect(await role("u1")).toBe("CHURCH_TEAM");
  });

  it("says so when they already organise it", async () => {
    expect(
      await addToChurchTeamAction({
        churchId: "c1",
        email: "admin@test.local",
      })
    ).toEqual({ success: "They are already on this Church's team." });
    expect(await role("admin")).toBe("CHURCH_ADMIN");
  });

  it("refuses before looking the email up", async () => {
    signInAs("u1");
    expect(
      await addToChurchTeamAction({
        churchId: "c1",
        email: "nobody@test.local",
      })
    ).toEqual({ error: "Unauthorised." });
  });

  it("reports an unknown email", async () => {
    expect(
      await addToChurchTeamAction({
        churchId: "c1",
        email: "nobody@test.local",
      })
    ).toEqual({ error: "No account found with that email." });
  });
});

describe("removeFromChurchTeamAction", () => {
  it("removes them from the team", async () => {
    await prisma.grant.create({
      data: { userId: "u1", churchId: "c1", role: "CHURCH_TEAM" },
    });

    expect(
      await removeFromChurchTeamAction({
        churchId: "c1",
        targetUserId: "u1",
      })
    ).toEqual({ success: "Removed from the team." });
    expect(await role("u1")).toBeNull();
  });

  it("refuses a guest", async () => {
    signInAs(null);
    expect(
      await removeFromChurchTeamAction({
        churchId: "c1",
        targetUserId: "admin",
      })
    ).toEqual({ error: "Unauthorised." });
  });
});
