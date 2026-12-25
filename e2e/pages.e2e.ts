import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEvent } from "./steps";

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

// Loads `path` in a page that has not loaded anything yet, and waits for it to
// go quiet. A session that arrives mid-hydration makes React re-render without
// reporting, which hides a hydration mismatch. So it arrives late.
async function loadWithLateSession(page: Page, path: string, title: string) {
  let held = false;
  await page.route(
    "**/api/auth/session",
    async (route) => {
      held = true;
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
  // Otherwise the protection above has stopped working.
  expect(held, "the session request was held back").toBe(true);
}

for (const who of ["guest", "churchAdmin"] as const)
  for (const [path, title] of Object.entries(PAGES[who]))
    test(`${path} loads without errors for ${who}`, async ({ openAs }) => {
      await loadWithLateSession(await openAs(who), path, title);
    });

for (const who of ["guest", "churchAdmin"] as const)
  test(`an Event page loads without errors for ${who}`, async ({ openAs }) => {
    const title = "New Servants Orientation Evening";
    // Each seed gives Events new ids, so its address is read from the app.
    const finder = await openAs(who);
    await openEvent(finder, title);
    const page = await openAs(who);
    await loadWithLateSession(page, new URL(finder.url()).pathname, title);
    // St. George's admin gets the control for editing it too.
    await expect(page.getByRole("link", { name: "Edit event" })).toHaveCount(
      who === "churchAdmin" ? 1 : 0
    );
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
