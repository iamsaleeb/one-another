import { defineConfig, devices } from "@playwright/test";

// `npm run test:e2e` (e2e/run.js) builds against a fresh e2e database first.
// The server inherits its environment from there.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const CI = !!process.env.CI;
// WebKit is what the iOS app runs in, Chromium the Android one. One at a time:
// the tests change data, so two browsers can't share a database.
const BROWSER = process.env.E2E_BROWSER || "chromium";
const PHONES: Record<string, string> = {
  chromium: "Pixel 7",
  webkit: "iPhone 15",
};
const PHONE = Object.hasOwn(PHONES, BROWSER) ? PHONES[BROWSER] : undefined;
if (!PHONE)
  throw new Error(`E2E_BROWSER must be chromium or webkit, not "${BROWSER}"`);

export default defineConfig({
  testDir: "./e2e",
  // Not Playwright's default, which would also pick up Jest's *.test.ts files.
  testMatch: "**/*.e2e.ts",
  forbidOnly: CI,
  globalTimeout: 8 * 60_000,
  // GitHub's machines have no graphics card, and WebKit takes about three times
  // as long as Chromium to draw there. Chromium keeps Playwright's own limits.
  ...(BROWSER === "webkit" && { timeout: 90_000, expect: { timeout: 15_000 } }),
  // Every test makes or picks data no other test changes.
  fullyParallel: true,
  workers: CI ? 2 : undefined,
  retries: CI ? 1 : 0,
  reporter: [
    ["list"],
    ["html", { open: "never" }],
    ...(CI ? [["github"] as const] : []),
  ],
  // The app ships only inside a phone's shell.
  use: {
    ...devices[PHONE],
    locale: "en-AU",
    timezoneId: "Australia/Sydney",
    baseURL: BASE_URL,
    // Of the failure itself: one that is rare seldom happens again on the retry.
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `${BASE_URL}/api/health`,
    // Another server would be another build, on another database.
    reuseExistingServer: false,
  },
  projects: [
    { name: "setup", testMatch: "**/auth.setup.ts" },
    { name: "phone", dependencies: ["setup"] },
  ],
});
