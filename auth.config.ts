import type { NextAuthConfig } from "next-auth";

// The images of link previews, which chat apps fetch as a guest. They show only
// what is public. Next.js ends most of their names with a hash.
const PREVIEW_IMAGE =
  /^(\/(events|series|churches|organisers)\/[^/]+)?\/opengraph-image(-[a-z0-9]+)?$/;

export const authConfig = {
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      if (PREVIEW_IMAGE.test(nextUrl.pathname)) return true;

      const isLoggedIn = !!auth?.user;
      const isAuthPage = nextUrl.pathname.startsWith("/login");
      const isPublicPage =
        nextUrl.pathname.startsWith("/terms") ||
        nextUrl.pathname.startsWith("/privacy") ||
        nextUrl.pathname === "/" ||
        nextUrl.pathname.startsWith("/churches") ||
        nextUrl.pathname === "/series" ||
        (nextUrl.pathname !== "/series/create" &&
          /^\/series\/[^/]+$/.test(nextUrl.pathname)) ||
        /^\/organisers\/[^/]+$/.test(nextUrl.pathname) ||
        (nextUrl.pathname !== "/events/create" &&
          /^\/events\/[^/]+$/.test(nextUrl.pathname));
      const isOnboardingPage = nextUrl.pathname.startsWith("/onboarding");

      if (isPublicPage) {
        if (isLoggedIn && auth?.user?.onboardingCompleted === false) {
          const onboardingUrl = new URL("/onboarding", nextUrl);
          onboardingUrl.searchParams.set("callbackUrl", nextUrl.pathname);
          return Response.redirect(onboardingUrl);
        }
        return true;
      }

      if (isAuthPage) {
        if (isLoggedIn) {
          return Response.redirect(new URL("/", nextUrl));
        }
        return true;
      }

      if (isOnboardingPage) {
        if (!isLoggedIn) {
          return Response.redirect(new URL("/login", nextUrl));
        }
        if (auth?.user?.onboardingCompleted === true) {
          return Response.redirect(new URL("/", nextUrl));
        }
        return true;
      }

      if (!isLoggedIn) {
        const loginUrl = new URL("/login", nextUrl);
        loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
        return Response.redirect(loginUrl);
      }

      if (auth?.user?.onboardingCompleted === false) {
        const onboardingUrl = new URL("/onboarding", nextUrl);
        onboardingUrl.searchParams.set("callbackUrl", nextUrl.pathname);
        return Response.redirect(onboardingUrl);
      }

      // Signed-in and onboarded only. Permission checks (e.g. /manage)
      // happen in pages and writes against the DB-loaded Ability.
      return true;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
