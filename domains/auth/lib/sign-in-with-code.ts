import { prisma } from "@/lib/db";
import { verifyOtp } from "../email/otp";
import { emailSchema } from "../validations/auth";

// The account a right sign-in code opens, or null. The first sign-in makes
// the account: holding the code proves the address is theirs. The sign-in
// endpoint can be called directly, so this parses its own input rather than
// trusting verifyOtpAction's.
export async function signInWithCode(
  credentials: Partial<Record<"email" | "otp", unknown>> | undefined
) {
  const parsed = emailSchema.safeParse(credentials?.email);
  const otp = credentials?.otp;
  if (!parsed.success || typeof otp !== "string") return null;
  const email = parsed.data;

  if (!(await verifyOtp(`auth:${email}`, otp))) return null;

  const emailVerified = new Date();
  return prisma.user
    .upsert({
      where: { email },
      create: { email, emailVerified },
      update: { emailVerified },
    })
    .catch(() => null);
}
