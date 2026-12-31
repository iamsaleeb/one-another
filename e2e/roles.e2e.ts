// What each role is offered, and what the server refuses it.
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { isMissing, openChurch, openEvent, openTab, startNew } from "./steps";

// One of St. George's, where none of these people has a role.
const ELSEWHERE = "New Servants Orientation Evening";

// The page of an Event they may not change.
async function cantEdit(page: Page, title: string): Promise<void> {
  await openEvent(page, title);
  await expect(
    page.getByRole("button", { name: "More options" })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit event" })).toHaveCount(0);
  expect(await isMissing(page, `${page.url()}/edit`)).toBe(true);
}

async function openOrganiser(page: Page, name: string): Promise<void> {
  await openChurch(page, /^St\. Mary/);
  const tab = await openTab(page, "Organisers");
  await tab.getByRole("link", { name }).click();
  await page.getByRole("heading", { level: 1, name }).waitFor();
}

async function openSeries(
  page: Page,
  church: RegExp,
  name: string
): Promise<void> {
  await openChurch(page, church);
  const tab = await openTab(page, "Series");
  await tab.getByRole("link", { name }).click();
  await page.getByRole("heading", { level: 1, name }).waitFor();
}

test("a Church's Team creates, but runs only what it made", async ({
  openAs,
}) => {
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await cantEdit(team, "Carols Around the Neighbourhood");
  await cantEdit(team, ELSEWHERE);
});

test("an Organiser's Admin runs that Organiser alone", async ({ openAs }) => {
  const admin = await openAs("organiserAdmin");
  const edit = admin.getByRole("link", { name: "Edit organiser" });
  const remove = admin.getByRole("button", { name: "Delete organiser" });
  await openOrganiser(admin, "St. Mary Sunday School");
  await expect(edit).toBeVisible();
  // Left to the Church's admins.
  await expect(remove).toHaveCount(0);
  await edit.click();
  await expect(admin.getByRole("textbox", { name: "Name" })).toHaveValue(
    "St. Mary Sunday School"
  );

  await openOrganiser(admin, "St. Mary Youth");
  await expect(edit).toHaveCount(0);
  expect(await isMissing(admin, `${admin.url()}/edit`)).toBe(true);
  await cantEdit(admin, ELSEWHERE);
});

test("an Organiser's Team creates under it, but can't change it", async ({
  openAs,
}) => {
  const team = await openAs("organiserTeam");
  await openOrganiser(team, "St. Mary Youth");
  await expect(team.getByRole("link", { name: "Create Event" })).toBeVisible();
  await expect(team.getByRole("link", { name: "Edit organiser" })).toHaveCount(
    0
  );
  expect(await isMissing(team, `${team.url()}/edit`)).toBe(true);
  await cantEdit(team, ELSEWHERE);
});

test("a Series' Manager runs it, and creates nothing else", async ({
  openAs,
}) => {
  const manager = await openAs("seriesManager");
  await openSeries(manager, /^St\. Mary/, "Lenten Tasbeha Nights");
  await expect(
    manager.getByRole("link", { name: "Add Session" })
  ).toBeVisible();
  await expect(
    manager.getByRole("button", { name: "Cancel series" })
  ).toBeVisible();
  await manager.goto("/");
  await expect(manager.getByRole("tab", { name: "All events" })).toBeVisible();
  await expect(manager.getByRole("button", { name: "Create new" })).toHaveCount(
    0
  );
  await cantEdit(manager, ELSEWHERE);
});

test("a Series' Editor changes it, but can't add to it or cancel it", async ({
  openAs,
}) => {
  const editor = await openAs("seriesEditor");
  await openSeries(editor, /^St\. Mark/, "Young Adults Fellowship");
  await expect(editor.getByRole("link", { name: "Edit series" })).toBeVisible();
  await expect(editor.getByRole("link", { name: "Add Session" })).toHaveCount(
    0
  );
  await expect(
    editor.getByRole("button", { name: /^(Cancel|Delete) series$/ })
  ).toHaveCount(0);
  await cantEdit(editor, ELSEWHERE);
});

for (const path of ["/my-events", "/inbox", "/manage", "/profile"])
  test(`a guest who opens ${path} is asked to sign in`, async ({ openAs }) => {
    const guest = await openAs("guest");
    await guest.goto(path);
    await expect(guest).toHaveURL(
      `/login?callbackUrl=${encodeURIComponent(path)}`
    );
    await expect(guest.getByRole("textbox", { name: "Email" })).toBeVisible();
  });
