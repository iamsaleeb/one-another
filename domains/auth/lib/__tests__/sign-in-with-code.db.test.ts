import { prisma } from "@/lib/db";
import { storeOtp } from "../../email/otp";
import { signInWithCode } from "../sign-in-with-code";

const EMAIL = "user@example.com";

beforeEach(() => storeOtp(`auth:${EMAIL}`, "123456"));

describe("signInWithCode", () => {
  it("makes the account on a first sign-in, with the address verified", async () => {
    const user = await signInWithCode({ email: EMAIL, otp: "123456" });

    expect(user?.email).toBe(EMAIL);
    const row = await prisma.user.findUniqueOrThrow({
      where: { email: EMAIL },
    });
    expect(row.id).toBe(user?.id);
    expect(row.emailVerified).toBeInstanceOf(Date);
    expect(row.onboardingCompleted).toBe(false);
  });

  it("signs an existing account in without making another", async () => {
    const existing = await prisma.user.create({
      data: { email: EMAIL, onboardingCompleted: true },
    });

    const user = await signInWithCode({ email: EMAIL, otp: "123456" });

    expect(user?.id).toBe(existing.id);
    expect(await prisma.user.count()).toBe(1);
    const row = await prisma.user.findUniqueOrThrow({
      where: { email: EMAIL },
    });
    expect(row.emailVerified).toBeInstanceOf(Date);
    expect(row.onboardingCompleted).toBe(true);
  });

  it("matches the address however it is typed", async () => {
    const user = await signInWithCode({
      email: "  User@Example.COM ",
      otp: "123456",
    });

    expect(user?.email).toBe(EMAIL);
  });

  it("refuses a wrong code and makes no account", async () => {
    expect(await signInWithCode({ email: EMAIL, otp: "654321" })).toBeNull();
    expect(await prisma.user.count()).toBe(0);
  });

  it.each([
    ["no credentials", undefined],
    ["a bad address", { email: "not-an-email", otp: "123456" }],
    ["a code that isn't text", { email: EMAIL, otp: 123456 }],
  ])("refuses %s", async (_label, credentials) => {
    expect(await signInWithCode(credentials)).toBeNull();
    expect(await prisma.user.count()).toBe(0);
  });
});
