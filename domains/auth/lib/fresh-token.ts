import type { JWT } from "next-auth/jwt";
import { prisma } from "@/lib/db";

// The session token brought up to date with its user, or null when the account
// was deleted. The database is the only source: a browser can send whatever it
// likes with a session update, so nothing it sends is ever copied in.
export async function withFreshUser(
  token: JWT,
  nowSeconds: number
): Promise<JWT | null> {
  if (!token.id) return token;
  const user = await prisma.user.findUnique({
    where: { id: token.id },
    select: {
      name: true,
      image: true,
      onboardingCompleted: true,
      emailVerified: true,
    },
  });
  if (!user) return null;
  return {
    ...token,
    name: user.name,
    picture: user.image,
    onboardingCompleted: user.onboardingCompleted,
    isEmailVerified: !!user.emailVerified,
    checkedAt: nowSeconds,
  };
}
