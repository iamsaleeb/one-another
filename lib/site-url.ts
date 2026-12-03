// The public origin, for absolute URLs in metadata, robots.txt and the
// sitemap. NEXT_PUBLIC_SITE_URL wins (e.g. a custom domain); on Vercel the
// project's production domain is the fallback; locally, the dev server.
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL("http://localhost:3000");
}

// Only production should be indexed; previews and local runs are not.
export function isIndexable(): boolean {
  return process.env.VERCEL_ENV === "production";
}
