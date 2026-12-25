import { z } from "zod";

// One account per address however it is typed: trimmed and lowercased before
// it is checked, stored or looked up.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Invalid email address" }));

export const requestOtpSchema = z.object({
  email: emailSchema,
});

// Digits in a sign-in code. Its few attempts and this length are what keep it
// from being guessed.
export const CODE_LENGTH = 8;

export const otpSchema = z.object({
  otp: z
    .string()
    .regex(/^\d+$/, `Code must be ${CODE_LENGTH} digits`)
    .length(CODE_LENGTH, `Code must be ${CODE_LENGTH} digits`),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type OtpInput = z.infer<typeof otpSchema>;
