import { prisma } from "@/lib/db";
import { withFreshUser } from "../fresh-token";

const NOW = 1_900_000_000;

describe("withFreshUser", () => {
  it("replaces what the token says with what is stored", async () => {
    await prisma.user.create({
      data: {
        id: "u1",
        email: "u1@test.local",
        name: "Nora",
        image: "/nora.jpg",
        onboardingCompleted: false,
      },
    });

    const token = await withFreshUser(
      {
        id: "u1",
        email: "u1@test.local",
        name: "Someone else",
        picture: "/else.jpg",
        onboardingCompleted: true,
        isEmailVerified: true,
      },
      NOW
    );

    expect(token).toEqual({
      id: "u1",
      email: "u1@test.local",
      name: "Nora",
      picture: "/nora.jpg",
      onboardingCompleted: false,
      isEmailVerified: false,
      checkedAt: NOW,
    });
  });

  it("is null once the account is deleted", async () => {
    expect(await withFreshUser({ id: "gone" }, NOW)).toBeNull();
  });

  it("leaves a token without a user as it is", async () => {
    expect(await withFreshUser({}, NOW)).toEqual({});
  });
});
