import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import type { Page } from "@playwright/test";
import {
  createSeries,
  newTitle,
  startNew,
  startSession,
  tapUntil,
} from "./steps";

// Opens what is at `address` and reports it.
async function report(member: Page, address: string) {
  await member.goto(address);
  const item = member.getByRole("menuitem", { name: "Report" });
  await tapUntil(member.getByRole("button", { name: "More options" }), item);
  await item.click();
  const drawer = member.getByRole("dialog", { name: "Report" });
  await drawer.getByRole("radio", { name: "Spam or misleading" }).click();
  await drawer.getByRole("button", { name: "Send report" }).click();
  await expect(drawer.getByText("Thanks. We'll review this.")).toBeVisible();
}

// From Manage to the reports on `name`, and removes it.
async function remove(admin: Page, what: "event" | "series", name: string) {
  await admin.goto("/manage");
  await admin.getByRole("link", { name: /^Reports/ }).click();
  await admin.getByRole("link", { name }).click();
  const drawer = admin.getByRole("dialog", { name: `Remove this ${what}?` });
  await tapUntil(admin.getByRole("button", { name: "Remove" }), drawer);
  await drawer.getByRole("textbox", { name: "Reason" }).fill("Not real");
  await drawer.getByRole("button", { name: "Remove" }).click();
  await expect(admin.getByRole("button", { name: "Restore" })).toBeVisible();
}

test("a reported Event is removed, then restored", async ({ openAs }) => {
  const title = newTitle("Reported");
  const [runner, member, admin] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
    openAs("platformAdmin"),
  ]);
  await startNew(runner, "Event");
  const event = await publishEvent(runner, { title });

  await report(member, event);
  await remove(admin, "event", title);

  const heading = { level: 1, name: title } as const;
  // Asked for, not opened: a page found missing once it is streaming makes React
  // log an error, which the fixture would fail on. Its status is 200 by then.
  const missing = await (await member.request.get(event)).text();
  expect(missing).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
  expect(missing).not.toContain(title);
  await runner.goto(event);
  await expect(runner.getByRole("heading", heading)).toBeVisible();
  await expect(
    runner.getByRole("alert").filter({ hasText: "removed by 1Another" })
  ).toContainText("Not real");
  await expect(runner.getByRole("link", { name: "Edit event" })).toBeHidden();

  await admin.goto("/manage/reports");
  const tab = admin.getByRole("tab", { name: "Done" });
  await tapUntil(tab, admin.getByRole("tabpanel", { name: "Done" }));
  await admin.getByRole("link", { name: title }).click();
  const restore = admin.getByRole("button", { name: "Restore" });
  await restore.click();
  await expect(restore).toBeHidden();

  await member.goto(event);
  await expect(member.getByRole("heading", heading)).toBeVisible();
});

test("a removed Series tells its runner where its sessions went", async ({
  openAs,
}) => {
  const name = newTitle("Reported Series");
  const session = newTitle("Session");
  const [runner, member, admin] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
    openAs("platformAdmin"),
  ]);
  const series = await createSeries(runner, name);
  await startSession(runner);
  const event = await publishEvent(runner, { title: session, inSeries: true });

  await report(member, series);
  await remove(admin, "series", name);

  await runner.goto(event);
  await runner.getByRole("link", { name }).click();
  await expect(runner.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(
    runner.getByText("Sessions are hidden while this series is removed")
  ).toBeVisible();
});
