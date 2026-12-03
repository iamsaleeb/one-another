import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/site-url";

// Signed-in and organiser pages are useless to a crawler (they redirect to
// sign-in), so only the public browsing pages are offered.
const PRIVATE = [
  "/api/",
  "/login",
  "/onboarding",
  "/profile",
  "/inbox",
  "/my-events",
  "/organiser",
  "/admin",
  "/events/create",
  "/series/create",
  "/*/edit",
  "/*/helpers",
  "/*/responses",
];

export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE },
    sitemap: new URL("/sitemap.xml", siteUrl()).toString(),
  };
}
