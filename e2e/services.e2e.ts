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
