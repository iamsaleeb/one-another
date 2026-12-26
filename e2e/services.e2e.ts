import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { choose, newTitle, tapUntil } from "./steps";

// Opens the Church's page at its Services tab.
async function openServices(page: Page): Promise<void> {
  await page.goto("/churches");
  await page.getByRole("link", { name: /St\. George/ }).click();
  await page.getByRole("heading", { level: 1, name: /St\. George/ }).waitFor();
  await tapUntil(
    page.getByRole("tab", { name: "Services" }),
    page.getByRole("heading", { name: "Every week" })
  );
}

test("an admin adds a weekly service, and members see it", async ({
  openAs,
}) => {
  const [admin, member] = await Promise.all([
    openAs("churchAdmin"),
    openAs("member"),
  ]);
  const name = newTitle("Service");

  await openServices(admin);
  await admin.getByRole("link", { name: "Manage services" }).click();
  await admin.getByRole("link", { name: "Add weekly service" }).click();
  await admin
    .getByRole("heading", { level: 1, name: "New weekly service" })
    .waitFor();
  await choose(admin, "Service", /^Other$/);
  await admin.getByRole("textbox", { name: "Service name" }).fill(name);
  await choose(admin, "Day", /^Sunday$/);
  await admin.getByLabel("Start", { exact: true }).fill("08:00");
  await admin.getByRole("button", { name: "Add service" }).click();
  await expect(admin).toHaveURL(/\/services$/);
  await expect(admin.getByRole("link", { name })).toBeVisible();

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
    await page.getByRole("link", { name: /Not added yet|services?$/ }).click();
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
