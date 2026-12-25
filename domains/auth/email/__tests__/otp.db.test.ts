import { prisma } from "@/lib/db";
import {
  codeIdentifier,
  generateOtp,
  MAX_OTP_ATTEMPTS,
  storeOtp,
  verifyOtp,
} from "../otp";

const EMAIL = "user@example.com";
const ID = codeIdentifier(EMAIL, "browser-1");
const OTHER_BROWSER = codeIdentifier(EMAIL, "browser-2");

describe("generateOtp", () => {
  it("gives eight digits, too many to guess", () => {
    for (let i = 0; i < 100; i++) expect(generateOtp()).toMatch(/^\d{8}$/);
  });
});

describe("verifyOtp", () => {
  it("accepts the right code once", async () => {
    await storeOtp(ID, "123456");

    expect(await verifyOtp(ID, "123456")).toBe(true);
    expect(await verifyOtp(ID, "123456")).toBe(false);
  });

  it("refuses an expired code", async () => {
    await storeOtp(ID, "123456", -1);

    expect(await verifyOtp(ID, "123456")).toBe(false);
  });

  it("spends the code after too many wrong guesses", async () => {
    await storeOtp(ID, "123456");
    for (let i = 0; i < MAX_OTP_ATTEMPTS; i++) {
      expect(await verifyOtp(ID, "000000")).toBe(false);
    }

    expect(await verifyOtp(ID, "123456")).toBe(false);
  });

  it("lets no more guesses through when they arrive at once", async () => {
    await storeOtp(ID, "123456");

    await Promise.all(
      Array.from({ length: MAX_OTP_ATTEMPTS * 4 }, () =>
        verifyOtp(ID, "000000")
      )
    );

    const row = await prisma.verificationToken.findFirstOrThrow({
      where: { identifier: ID },
    });
    expect(row.attempts).toBe(MAX_OTP_ATTEMPTS);
    expect(await verifyOtp(ID, "123456")).toBe(false);
  });

  it("starts a new code with a fresh count", async () => {
    await storeOtp(ID, "123456");
    for (let i = 0; i < MAX_OTP_ATTEMPTS; i++) await verifyOtp(ID, "000000");

    await storeOtp(ID, "654321");

    expect(await verifyOtp(ID, "654321")).toBe(true);
  });

  it("keeps each browser's code to itself", async () => {
    await storeOtp(ID, "123456");
    await storeOtp(OTHER_BROWSER, "654321");

    expect(await verifyOtp(OTHER_BROWSER, "123456")).toBe(false);
    expect(await verifyOtp(ID, "123456")).toBe(true);
  });

  it("isn't spent by another browser's wrong guesses", async () => {
    await storeOtp(ID, "123456");
    await storeOtp(OTHER_BROWSER, "654321");
    for (let i = 0; i < MAX_OTP_ATTEMPTS; i++)
      await verifyOtp(OTHER_BROWSER, "000000");

    expect(await verifyOtp(ID, "123456")).toBe(true);
  });
});

describe("storeOtp", () => {
  it("clears the address's expired codes and no others", async () => {
    const stranger = codeIdentifier("other@example.com", "browser-3");
    const live = codeIdentifier(EMAIL, "browser-4");
    await storeOtp(OTHER_BROWSER, "111111", -1);
    await storeOtp(stranger, "222222", -1);
    await storeOtp(live, "333333");

    await storeOtp(ID, "123456");

    const rows = await prisma.verificationToken.findMany();
    expect(rows.map((r) => r.identifier).sort()).toEqual(
      [stranger, live, ID].sort()
    );
  });
});
