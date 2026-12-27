import { expect, test } from "./fixtures";
import { newTitle, publishEvent, startNew, tapUntil } from "./steps";

test("a reported Event is removed, then restored", async ({ openAs }) => {
  const title = newTitle("Reported");
  const [runner, member, admin] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
    openAs("platformAdmin"),
  ]);
  await startNew(runner, "Event");
  const event = await publishEvent(runner, { title });

  await member.goto(event);
  const report = member.getByRole("menuitem", { name: "Report" });
  await tapUntil(member.getByRole("button", { name: "More options" }), report);
  await report.click();
  const drawer = member.getByRole("dialog", { name: "Report" });
  await drawer.getByRole("radio", { name: "Spam or misleading" }).click();
  await drawer.getByRole("button", { name: "Send report" }).click();
  await expect(drawer.getByText("Thanks. We'll review this.")).toBeVisible();

  await admin.goto("/manage");
  await admin.getByRole("link", { name: /^Reports/ }).click();
  await admin.getByRole("link", { name: title }).click();
  const remove = admin.getByRole("dialog", { name: "Remove this event?" });
  await tapUntil(admin.getByRole("button", { name: "Remove" }), remove);
  await remove
    .getByRole("textbox", { name: "Reason" })
    .fill("Not a real event");
  await remove.getByRole("button", { name: "Remove" }).click();
  const restore = admin.getByRole("button", { name: "Restore" });
  await expect(restore).toBeVisible();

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
  ).toContainText("Not a real event");
  await expect(runner.getByRole("link", { name: "Edit event" })).toBeHidden();

  await admin.goto("/manage/reports");
  const tab = admin.getByRole("tab", { name: "Done" });
  await tapUntil(tab, admin.getByRole("tabpanel", { name: "Done" }));
  await admin.getByRole("link", { name: title }).click();
  await restore.click();
  await expect(restore).toBeHidden();

  await member.goto(event);
  await expect(member.getByRole("heading", heading)).toBeVisible();
});
