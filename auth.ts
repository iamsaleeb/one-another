import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { withFreshUser } from "@/domains/auth/lib/fresh-token";
import { signInWithCode } from "@/domains/auth/lib/sign-in-with-code";
import { currentSignInRequest } from "@/domains/auth/lib/sign-in-request";
import { authConfig } from "./auth.config";

// How often a session re-reads its user, to pick up profile changes and to
// end sessions whose account was deleted.
const USER_RECHECK_SECONDS = 5 * 60;

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 14 * 24 * 60 * 60, // 14 days
    updateAge: 60 * 60, // re-issue JWT hourly to refresh profile flags
  },
  providers: [
    Credentials({
      id: "otp",
      credentials: { email: {}, otp: {} },
      authorize: async (credentials) =>
        signInWithCode(credentials, await currentSignInRequest()),
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger }) {
      const now = Math.floor(Date.now() / 1000);
      // Grants are never stored in the token (ADR 0001); only the profile.
      // `iat` can't time this: the proxy re-signs the token on every request.
      const shouldRefresh =
        !!user ||
        // The browser says the profile changed.
        trigger === "update" ||
        token.onboardingCompleted === undefined ||
        now - (token.checkedAt ?? 0) > USER_RECHECK_SECONDS;

      if (user) {
        if (!user.id) return token;
        token.id = user.id;
        token.onboardingCompleted =
          (user as { onboardingCompleted?: boolean }).onboardingCompleted ??
          false;
        token.isEmailVerified = !!(user as { emailVerified?: Date | null })
          .emailVerified;
      }

      // Null, which signs out, when the account was deleted (e.g. from another
      // device).
      return shouldRefresh ? withFreshUser(token, now) : token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id ?? "";
        session.user.onboardingCompleted = token.onboardingCompleted ?? false;
        session.user.isEmailVerified = token.isEmailVerified ?? false;
      }
      return session;
    },
  },
});
