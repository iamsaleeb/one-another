import { readdirSync } from "node:fs";
import type { NextConfig } from "next";

// Migration folders start with a timestamp, so the last by name is the newest
const latestMigration = readdirSync("prisma/migrations", {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .at(-1);

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Fixed at build time: the migrations aren't deployed with the app. Lets
  // /api/health tell whether its database is migrated.
  env: { LATEST_MIGRATION: latestMigration },
  // The behaviour so far, now stated. `true` prefetches one shell per route and
  // changes how navigation feels; Next.js 17 makes it the only option.
  partialPrefetching: false,
  // Lets proxy.ts tell a preload from a page someone opens.
  skipProxyUrlNormalize: true,
  // Ships ES modules only, which Jest can't require. next/jest reads this list
  // to know which packages to transform.
  transpilePackages: ["@animate-ui/react"],
  // Allow Capacitor dev origins so the Android emulator (10.0.2.2) and iOS
  // simulator (localhost) can load JS bundles from the Next.js dev server.
  // Without this, Next.js 15+ blocks requests with non-localhost Host headers,
  // meaning React never hydrates and onClick handlers never attach.
  allowedDevOrigins: [
    "10.0.2.2", // Android emulator
    "192.168.0.3", // physical device on LAN
  ],
  headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // HTTPS only, for two years. Subdomains are left out: other sites
          // may live on them. Browsers ignore it over plain http, so local dev
          // is unaffected.
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
          // No other site may frame the app (clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  images: {
    minimumCacheTTL: 60 * 60 * 24 * 7, // 7 days — optimized images are immutable for a given URL
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },
};

export default nextConfig;
