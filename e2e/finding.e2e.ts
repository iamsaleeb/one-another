import type { Page } from "@playwright/test";
import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import { newTitle, startNew, tapUntil } from "./steps";

test("search narrows by words, Category and day", async ({ openAs }) => {
  const title = newTitle("Found");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  await startNew(team, "Event");
  await publishEvent(team, {
    title,
    category: "Youth Meeting",
    starts: { inDays: 1, at: "18:00" },
    ends: { inDays: 1, at: "19:00" },
  });

  await guest.goto("/");
  const search = guest.getByPlaceholder("Search events & churches…");
  const filter = (name: string) =>
    guest.getByRole("radio", { name, exact: true });
  const found = guest.getByRole("link", { name: title });
  await tapUntil(search, filter("Tomorrow"));
  await search.fill(title);
  await search.press("Enter");
  await expect(guest).toHaveURL(/\?q=/);
  await expect(found).toBeVisible();

  // Sending the search closes the filters.
  await expect(filter("Tomorrow")).toHaveCount(0);
  await tapUntil(search, filter("Tomorrow"));
  await filter("Youth Meeting").click();
  await expect(guest).toHaveURL(/category=/);
  await expect(found).toBeVisible();
  await filter("Tomorrow").click();
  await expect(guest).toHaveURL(/when=tomorrow/);
  await expect(found).toBeVisible();
  await filter("Today").click();
  await expect(guest.getByText("No results found")).toBeVisible();
  await filter("Tomorrow").click();
  await expect(found).toBeVisible();
  await filter("Bible Study").click();
  await expect(guest.getByText("No results found")).toBeVisible();
  await expect(found).toHaveCount(0);

  await guest.keyboard.press("Escape");
  await guest.getByRole("link", { name: "Clear search" }).click();
  await expect(guest).toHaveURL("/");
  await expect(
    guest.getByRole("heading", { level: 1, name: "Home" })
  ).toBeAttached();
  await expect(search).toHaveValue("");
});

// Scrolls to the last Event until there are more than the first ten.
async function loadsMore(page: Page): Promise<void> {
  const events = page
    .getByRole("main")
    .locator('a[href^="/events/"]:not([href$="/create"])');
  await expect(events.nth(9)).toBeVisible();
  await expect(async () => {
    await events.last().hover();
    expect(await events.count()).toBeGreaterThan(10);
  }).toPass({ timeout: 15_000 });
}

test("Home loads more Events as it is scrolled", async ({ openAs }) => {
  const guest = await openAs("guest");
  await guest.goto("/");
  await loadsMore(guest);
});

test("Manage loads more Events as it is scrolled", async ({ openAs }) => {
  const admin = await openAs("platformAdmin");
  await admin.goto("/manage/events");
  await loadsMore(admin);
});
