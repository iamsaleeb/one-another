import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // Not Playwright's default, which would also pick up Jest's *.test.ts files.
  testMatch: "**/*.e2e.ts",
});
