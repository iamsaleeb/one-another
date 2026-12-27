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
    "/manage/events": "My Events & Series",
    "/profile/edit": "Edit Profile",
    "/profile/notifications": "Notifications",
  },
} as const;

// Loads `path` in a page that has not loaded anything yet, and waits for it to
// go quiet. A session that arrives mid-hydration makes React re-render without
// reporting, which hides a hydration mismatch. So it arrives late.
async function loadWithLateSession(page: Page, path: string, title: string) {
  await page.route(
    "**/api/auth/session",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue();
    },
    // Only the first can land mid-hydration.
    { times: 1 }
  );
  // Fails if nothing asks for the session, as then nothing was held back.
  // Watched from before the page loads, and awaited: on a slow machine the
  // request can start after the network has already gone quiet.
  const session = page.waitForResponse("**/api/auth/session");
  await page.goto(path);
  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();
  await session;
  // Hydration errors come after the content; let the page go quiet.
  await page.waitForLoadState("networkidle");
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

// As for Events: a list gives the address, then a fresh browser loads it.
for (const [what, list, name] of [
  ["a Church", "/churches", "St. Mary & St. Athanasius Coptic Orthodox Church"],
  ["a Series", "/series", "Young Adults Fellowship"],
] as const)
  test(`${what} page loads without errors for guest`, async ({ openAs }) => {
    const finder = await openAs("guest");
    await finder.goto(list);
    await finder.getByRole("link", { name }).first().click();
    await finder.getByRole("heading", { level: 1, name }).waitFor();
    const page = await openAs("guest");
    await loadWithLateSession(page, new URL(finder.url()).pathname, name);
  });

test("an Organiser page loads without errors for guest", async ({ openAs }) => {
  const name = "St. Mary Youth";
  const finder = await openAs("guest");
  await finder.goto("/churches");
  await finder
    .getByRole("link", { name: /^St\. Mary/ })
    .first()
    .click();
  await finder.getByRole("tab", { name: "Organisers" }).click();
  await finder.getByRole("link", { name }).click();
  await finder.getByRole("heading", { level: 1, name }).waitFor();
  const page = await openAs("guest");
  await loadWithLateSession(page, new URL(finder.url()).pathname, name);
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
