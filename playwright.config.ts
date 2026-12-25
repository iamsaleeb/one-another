import { defineConfig, devices } from "@playwright/test";

// `npm run test:e2e` (e2e/run.js) builds against a fresh e2e database first.
// The server inherits its environment from there.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "./e2e",
  // Not Playwright's default, which would also pick up Jest's *.test.ts files.
  testMatch: "**/*.e2e.ts",
  forbidOnly: CI,
  globalTimeout: 8 * 60_000,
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
    ...devices["Pixel 7"],
    locale: "en-AU",
    timezoneId: "Australia/Sydney",
    baseURL: BASE_URL,
    trace: "on-first-retry",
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
