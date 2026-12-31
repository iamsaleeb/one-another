import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import {
  cancelEvent,
  isMissing,
  newPerson,
  newTitle,
  openEvent,
  openInManage,
  register,
  shownText,
  startNew,
  tapUntil,
} from "./steps";

test("a cancelled Event comes back on", async ({ openAs }) => {
  const title = newTitle("Restored");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  await startNew(team, "Event");
  const event = await publishEvent(team, { title, registration: true });
  await cancelEvent(team, event, "No one can lead it.");
  await member.goto(event);
  const notice = shownText(member, "This event has been cancelled.");
  await expect(notice).toBeVisible();
  await expect(shownText(member, "No one can lead it.")).toBeVisible();
  await expect(
    member.getByRole("button", { name: "Register", exact: true })
  ).toHaveCount(0);

  const dialog = team.getByRole("alertdialog", { name: "Restore this event?" });
  await tapUntil(team.getByRole("button", { name: "Restore event" }), dialog);
  await dialog.getByRole("button", { name: "Restore event" }).click();
  await expect(
    team.getByRole("button", { name: "Cancel event" })
  ).toBeVisible();

  await member.reload();
  await register(member, title);
  await expect(notice).toHaveCount(0);
});

test("a member lets go of a saved Event once it is cancelled", async ({
  openAs,
}) => {
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  await startNew(team, "Event");
  const event = await publishEvent(team, { title: newTitle("Let go") });
  const button = (name: string) =>
    member.getByRole("button", { name, exact: true });
  await member.goto(event);
  await tapUntil(button("Save"), button("Saved"));
  await expect(button("Saved")).toBeEnabled();

  await cancelEvent(team, event, "No one can lead it.");
  await member.reload();
  await expect(
    shownText(member, "This event has been cancelled.")
  ).toBeVisible();
  // The button goes before the server answers.
  await expect(async () => {
    await Promise.all([
      member.waitForResponse((r) => r.request().method() === "POST", {
        timeout: 5000,
      }),
      button("Saved").click({ timeout: 1000 }),
    ]);
  }).toPass({ timeout: 15_000 });
  // In a page of its own: this one is still refreshing, and WebKit logs an error
  // when a page is left before that is done.
  const later = await member.context().newPage();
  await later.goto(event);
  await expect(
    shownText(later, "This event has been cancelled.")
  ).toBeVisible();
  await expect(
    later.getByRole("button", { name: "Saved", exact: true })
  ).toHaveCount(0);
});

test("cancelling reaches the Inbox of who registered", async ({ openAs }) => {
  const title = newTitle("Flooded");
  const team = await openAs("churchTeam");
  const person = await newPerson(openAs, "Demiana Gerges");
  await startNew(team, "Event");
  const event = await publishEvent(team, { title, registration: true });
  await person.goto(event);
  await register(person, title);
  await cancelEvent(team, event, "The hall is flooded.");

  const notice = person.getByRole("link", { name: title });
  await expect(async () => {
    await person.goto("/inbox");
    await expect(notice).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 15_000 });
  await expect(notice).toContainText("Cancelled: The hall is flooded.");
  await notice.click();
  await expect(person).toHaveURL(event);
  await expect(
    shownText(person, "This event has been cancelled.")
  ).toBeVisible();
});

test("a draft is deleted", async ({ openAs }) => {
  const title = newTitle("Deleted");
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await team.getByRole("textbox", { name: "Title" }).fill(title);
  await team.getByRole("combobox", { name: "Church" }).click();
  await team.getByRole("option", { name: /^St\. Mary/ }).click();
  await expect(shownText(team, "Progress saved")).toBeVisible();
  await openInManage(team, title);
  const draft = team.url();

  const dialog = team.getByRole("alertdialog", { name: "Delete this event?" });
  await tapUntil(team.getByRole("button", { name: "Delete event" }), dialog);
  await dialog.getByRole("button", { name: "Delete event" }).click();
  await expect(team).toHaveURL("/manage/events");
  await expect(team.getByRole("link", { name: title })).toHaveCount(0);
  expect(await isMissing(team, draft)).toBe(true);
});

test("an Event that has started can't be changed", async ({ openAs }) => {
  const admin = await openAs("platformAdmin");
  const edit = admin.getByRole("link", { name: "Edit event" });
  const cancel = admin.getByRole("button", { name: "Cancel event" });
  // One still to come, in the same Church, which they can change.
  await openEvent(admin, "Texas Coptic Youth Conference 2026");
  await expect(edit).toBeVisible();
  await expect(cancel).toBeVisible();

  // Seeded as started half an hour ago.
  await openEvent(admin, "Midweek Bible Study — The Gospel of St. John");
  const event = admin.url();
  await expect(shownText(admin, "Fellowship Hall")).toBeVisible();
  await expect(edit).toHaveCount(0);
  await expect(cancel).toHaveCount(0);
  await admin.goto(`${event}/edit`);
  await expect(admin).toHaveURL(event);
});
