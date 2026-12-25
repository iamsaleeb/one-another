import { expect, test as base } from "@playwright/test";
import { stubVercelScripts, test, watchErrors } from "./fixtures";

base("console errors and uncaught errors are caught", async ({ page }) => {
  const errors = watchErrors(page.context());
  await stubVercelScripts(page.context());
  await page.goto("/terms");
  await page.evaluate(() => {
    console.error("from the console");
    setTimeout(() => {
      throw new Error("uncaught");
    });
  });
  await expect
    .poll(() => errors)
    .toEqual([
      expect.stringContaining("from the console"),
      expect.stringContaining("uncaught"),
    ]);
});

test("pages open at phone size, signed in", async ({ openAs }) => {
  const page = await openAs("member");
  await page.goto("/");
  expect(page.viewportSize()?.width).toBeLessThan(450);
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
});
