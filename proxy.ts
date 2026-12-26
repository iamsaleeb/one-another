import type { NextProxy } from "next/server";
import { auth } from "@/auth";

// It can be a proxy, but its types only allow for that when exported as one.
const authProxy = auth as unknown as NextProxy;

// `auth` renews the session cookie on every request. A preload mustn't: one that
// finishes after its reader signs out would sign them back in.
export const proxy: NextProxy = async (request, event) => {
  const response = await authProxy(request, event);
  // Only here because next.config.ts sets `skipProxyUrlNormalize`.
  if (request.headers.has("next-router-prefetch"))
    response?.headers.delete("set-cookie");
  return response;
};

export const config = {
  // Exclude API routes, static files, and image optimisation paths.
  // All /(app) pages are protected by the `authorized` callback in auth.config.ts.
  matcher: ["/((?!api|_next/static|_next/image|favicon\\.ico|.*\\..*).*)"],
};
