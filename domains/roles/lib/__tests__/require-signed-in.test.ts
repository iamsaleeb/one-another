jest.mock("server-only", () => ({}));
jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

import { redirect } from "next/navigation";
import { requireSignedIn } from "../require-signed-in";
import { grants, signInAs } from "@/domains/roles/testing";

describe("requireSignedIn", () => {
  it("gives a signed-in user's id and Ability", async () => {
    signInAs(
      "u1",
      grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] })
    );
    const { userId, ability } = await requireSignedIn();
    expect(userId).toBe("u1");
    expect(ability.can("manage_members", "Church")).toBe(true);
  });

  it("sends a guest home", async () => {
    signInAs(null);
    await expect(requireSignedIn()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/");
  });
});
