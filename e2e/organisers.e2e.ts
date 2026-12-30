import { publishEvent, textbox } from "./event-form";
import { expect, test } from "./fixtures";
import {
  isMissing,
  newTitle,
  openChurch,
  openTab,
  shownText,
  tapUntil,
} from "./steps";

test("an Organiser is created, renamed and deleted", async ({ openAs }) => {
  const name = newTitle("Choir");
  const renamed = newTitle("Renamed choir");
  const title = newTitle("Rehearsal");
  const [admin, guest] = await Promise.all([
    openAs("churchAdmin"),
    openAs("guest"),
  ]);

  await openChurch(admin, /St\. George/);
  const tab = await openTab(admin, "Organisers");
  await tab.getByRole("link", { name: "Add organiser" }).click();
  await textbox(admin, "Name").fill(name);
  await textbox(admin, "Description").fill("Written by a browser test.");
  await admin.getByRole("button", { name: "Create organiser" }).click();
  await admin.getByRole("heading", { level: 1, name }).waitFor();
  const organiser = admin.url();

  await admin.getByRole("link", { name: "Create Event" }).click();
  await admin
    .getByRole("heading", { level: 1, name: "Create Event" })
    .waitFor();
  const event = await publishEvent(admin, { title, fixedHost: true });
  await guest.goto(organiser);
  await expect(guest.getByRole("link", { name: title })).toBeVisible();
  // Opened now, so its name is remembered from before the change.
  await guest.goto(event);
  await expect(guest.getByRole("link", { name, exact: true })).toBeVisible();

  await admin.goto(organiser);
  await admin.getByRole("link", { name: "Edit organiser" }).click();
  await admin
    .getByRole("heading", { level: 1, name: "Edit Organiser" })
    .waitFor();
  await textbox(admin, "Name").fill(renamed);
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin).toHaveURL(organiser);
  await guest.reload();
  const host = guest.getByRole("link", { name: renamed, exact: true });
  await expect(host).toBeVisible();

  const dialog = admin.getByRole("alertdialog", {
    name: "Delete this organiser?",
  });
  await tapUntil(
    admin.getByRole("button", { name: "Delete organiser" }),
    dialog
  );
  await dialog.getByRole("button", { name: "Delete organiser" }).click();
  await expect(admin).toHaveURL(/\/churches\/[^/]+$/);

  await guest.reload();
  await expect(
    guest.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();
  await expect(shownText(guest, "Hosted by")).toBeVisible();
  await expect(guest.getByRole("link", { name: /^St\. George/ })).toBeVisible();
  await expect(host).toHaveCount(0);
  expect(await isMissing(guest, organiser)).toBe(true);
});
