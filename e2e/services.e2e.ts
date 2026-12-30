import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { addDays, isInRange, passionWeek } from "../lib/coptic-calendar";
import { dayText, field } from "./event-form";
import { choose, newTitle, openChurch, openTab, tapUntil } from "./steps";

// Opens the Church's page at its Services tab.
async function openServices(page: Page): Promise<void> {
  await openChurch(page, /St\. George/);
  await openTab(page, "Services");
}

// At St. George's, which decides what its page shows.
const today = () =>
  // en-CA writes YYYY-MM-DD.
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });

// Weekly services are paused in Passion Week, so their times aren't shown.
function skipInPassionWeek() {
  const day = today();
  test.skip(isInRange(passionWeek(day), day), "It is Passion Week");
}

// A day soon, but not in Passion Week, which shows its services in its own tab.
function dayOutsidePassionWeek(): string {
  const day = addDays(today(), 10);
  const week = passionWeek(day);
  return isInRange(week, day) ? addDays(week.from, -1) : day;
}

// Adds a service named `name`, on Sundays at 8:00 am.
async function addWeekly(admin: Page, name: string): Promise<void> {
  await openServices(admin);
  await admin.getByRole("link", { name: "Manage services" }).click();
  await admin.getByRole("link", { name: "Add weekly service" }).click();
  await admin
    .getByRole("heading", { level: 1, name: "New weekly service" })
    .waitFor();
  await choose(admin, "Service", /^Other$/);
  await admin.getByRole("textbox", { name: "Service name" }).fill(name);
  await choose(admin, "Day", /^Sunday$/);
  await field(admin, "Start").fill("08:00");
  await admin.getByRole("button", { name: "Add service" }).click();
  await expect(admin).toHaveURL(/\/services$/);
  await expect(admin.getByRole("link", { name })).toBeVisible();
}

test("an admin adds a weekly service, and members see it", async ({
  openAs,
}) => {
  skipInPassionWeek();
  const [admin, member] = await Promise.all([
    openAs("churchAdmin"),
    openAs("member"),
  ]);
  const name = newTitle("Service");

  await addWeekly(admin, name);

  await openServices(member);
  await expect(
    member.getByRole("listitem").filter({ hasText: name })
  ).toContainText("8:00 am");
  await expect(
    member.getByRole("link", { name: "Manage services" })
  ).toHaveCount(0);
});

test("an admin corrects a Passion Week time just after saving it", async ({
  openAs,
}) => {
  const page = await openAs("churchAdmin");
  const start = page
    .getByRole("region", { name: /Palm Sunday/ })
    .getByRole("group", { name: "Evening Pascha" })
    .getByLabel("Start", { exact: true });
  const openWeek = async () => {
    await page.locator('a[href$="/services/passion-week"]:visible').click();
    await page
      .getByRole("heading", { level: 1, name: "Passion Week" })
      .waitFor();
  };
  const save = async () => {
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(/\/services$/);
  };

  await openServices(page);
  await page.getByRole("link", { name: "Manage services" }).click();
  await openWeek();
  await start.fill("18:00");
  await save();
  // Next keeps the form it just left, which must not be what is saved again.
  await openWeek();
  await expect(start).toHaveValue("18:00");
  await start.fill("19:00");
  await save();
  await openWeek();
  await expect(start).toHaveCount(1);
  await expect(start).toHaveValue("19:00");
});

test("a weekly service is changed, skipped once, then deleted", async ({
  openAs,
}) => {
  skipInPassionWeek();
  const [admin, member] = await Promise.all([
    openAs("churchAdmin"),
    openAs("member"),
  ]);
  const name = newTitle("Matins");
  const row = member.getByRole("listitem").filter({ hasText: name });
  const link = admin.getByRole("link", { name });
  await addWeekly(admin, name);

  await link.click();
  const start = field(admin, "Start");
  await expect(start).toHaveValue("08:00");
  await start.fill("09:15");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin).toHaveURL(/\/services$/);
  await openServices(member);
  await expect(row).toContainText("9:15 am");
  await expect(row).not.toContainText("Not on");

  await link.click();
  const cancel = admin.getByRole("button", { name: /^Cancel Sun / }).first();
  const day = (await cancel.getAttribute("aria-label"))!.slice(
    "Cancel ".length
  );
  const undo = admin.getByRole("button", { name: `Undo ${day}` });
  await tapUntil(cancel, undo);
  await expect(undo).toBeEnabled();
  await openServices(member);
  await expect(row).toContainText(`Not on ${day}`);

  const dialog = admin.getByRole("alertdialog", { name: /^Delete / });
  await tapUntil(
    admin.getByRole("button", { name: "Delete", exact: true }),
    dialog
  );
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(admin).toHaveURL(/\/services$/);
  await openServices(member);
  await expect(row).toHaveCount(0);
});

test("a service on one date shows with its date", async ({ openAs }) => {
  const [admin, member] = await Promise.all([
    openAs("churchAdmin"),
    openAs("member"),
  ]);
  const name = newTitle("Vigil");
  const date = dayOutsidePassionWeek();
  await openServices(admin);
  await admin.getByRole("link", { name: "Manage services" }).click();
  await admin.getByRole("link", { name: "Add special service" }).click();
  await field(admin, "Date").waitFor();
  await choose(admin, "Service", /^Other$/);
  await admin.getByRole("textbox", { name: "Service name" }).fill(name);
  await field(admin, "Date").fill(date);
  await field(admin, "Start").fill("19:30");
  await admin.getByRole("button", { name: "Add service" }).click();
  await expect(admin).toHaveURL(/\/services$/);

  await openServices(member);
  const row = member.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText(dayText(date));
  await expect(row).toContainText("7:30 pm");
});
