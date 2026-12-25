import { z } from "zod";
import { requestOtpSchema, otpSchema } from "@/domains/auth/validations/auth";

describe("requestOtpSchema", () => {
  it("accepts a valid email", () => {
    expect(
      requestOtpSchema.safeParse({ email: "user@example.com" }).success
    ).toBe(true);
  });

  it("rejects an invalid email format", () => {
    const result = requestOtpSchema.safeParse({ email: "not-an-email" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(z.flattenError(result.error).fieldErrors.email).toContain(
        "Invalid email address"
      );
    }
  });

  it("rejects an empty email", () => {
    const result = requestOtpSchema.safeParse({ email: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(z.flattenError(result.error).fieldErrors.email).toBeDefined();
    }
  });
});

describe("otpSchema", () => {
  it("accepts an 8-digit string", () => {
    expect(otpSchema.safeParse({ otp: "12345678" }).success).toBe(true);
  });

  it("rejects fewer than 8 digits", () => {
    expect(otpSchema.safeParse({ otp: "1234567" }).success).toBe(false);
  });

  it("rejects more than 8 digits", () => {
    expect(otpSchema.safeParse({ otp: "123456789" }).success).toBe(false);
  });

  it("rejects non-digit characters", () => {
    expect(otpSchema.safeParse({ otp: "1234567a" }).success).toBe(false);
  });

  it("rejects empty string", () => {
    expect(otpSchema.safeParse({ otp: "" }).success).toBe(false);
  });
});
