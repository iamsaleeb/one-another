import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { signInWithCode } from "@/domains/auth/lib/sign-in-with-code";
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
      authorize: signInWithCode,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, trigger, session }) {
      if (trigger === "update") {
        if (session?.onboardingCompleted !== undefined)
          token.onboardingCompleted = session.onboardingCompleted;
        if (session?.name !== undefined) token.name = session.name;
        if (session?.image !== undefined) token.picture = session.image;
        return token;
      }

      const now = Math.floor(Date.now() / 1000);
      // Grants are never stored in the token (ADR 0001); only profile flags.
      // `iat` can't time this: the proxy re-signs the token on every request.
      const shouldRefresh =
        !!user ||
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

      if (shouldRefresh && token.id) {
        // Tokens issued before ADR 0001 also carried Grants; drop them.
        delete token.isPlatformAdmin;
        delete token.churchMemberships;
        const freshUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { onboardingCompleted: true, emailVerified: true },
        });
        // The account was deleted (e.g. from another device): sign out.
        if (!freshUser) return null;
        token.onboardingCompleted = freshUser.onboardingCompleted;
        token.isEmailVerified = !!freshUser.emailVerified;
        token.checkedAt = now;
      }

      return token;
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
