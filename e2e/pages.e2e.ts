import { expect, test } from "./fixtures";

const PAGES = {
  guest: { "/": "Home", "/churches": "Churches", "/series": "Series" },
  churchAdmin: {
    "/": "Home",
    "/churches": "Churches",
    "/series": "Series",
    "/my-events": "My Events",
    "/inbox": "Inbox",
    "/profile": "Fr. Antonious Farag",
    "/manage": "Manage",
  },
} as const;

for (const who of ["guest", "churchAdmin"] as const)
  for (const [path, title] of Object.entries(PAGES[who]))
    test(`${path} loads without errors for ${who}`, async ({ openAs }) => {
      const page = await openAs(who);
      // A session that arrives mid-hydration makes React re-render without
      // reporting, which hides a hydration mismatch. So it arrives late.
      await page.route(
        "**/api/auth/session",
        async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          await route.continue();
        },
        // Only the first can land mid-hydration.
        { times: 1 }
      );
      await page.goto(path);
      await expect(
        page.getByRole("heading", { level: 1, name: title })
      ).toBeVisible();
      // Hydration errors come after the content; let the page go quiet.
      await page.waitForLoadState("networkidle");
    });

test("a guest opens an Event from Home", async ({ openAs }) => {
  const page = await openAs("guest");
  await page.goto("/");
  await page
    .locator('a[href^="/events/"]')
    .filter({ visible: true })
    .first()
    .click();
  await expect(page).toHaveURL(/\/events\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();
});
