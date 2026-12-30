import type { Page } from "@playwright/test";
import { sessionFile } from "./accounts";
import {
  addQuestion,
  dayText,
  editEvent,
  field,
  fillEnd,
  fillStart,
  goToStep,
  localDate,
  next,
  onStep,
  publishEvent,
  registrationSwitch,
  saveChanges,
  textbox,
  type EventInput,
} from "./event-form";
import { expect, stubVercelScripts, test } from "./fixtures";
import {
  newTitle,
  openEvent,
  register,
  shownText,
  startNew,
  tapUntil,
} from "./steps";

// Publishes an Event and returns its address.
async function newEvent(team: Page, input: EventInput): Promise<string> {
  await startNew(team, "Event");
  return publishEvent(team, input);
}

test("new start and end times reach guests", async ({ openAs }) => {
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title: newTitle("Times") });
  const day = dayText(await localDate(team, 30));
  // Opened before the edit too, so a page kept from then would show.
  await guest.goto(event);
  await expect(shownText(guest, `${day}, 6:00 – 8:00 pm`)).toBeVisible();

  await editEvent(team, event, "When & Where");
  await expect(field(team, "Start Time")).toHaveValue("18:00");
  await expect(field(team, "End Time")).toHaveValue("20:00");
  await field(team, "Start Time").fill("19:30");
  await field(team, "End Time").fill("21:15");
  await saveChanges(team, event);

  await guest.reload();
  await expect(shownText(guest, `${day}, 7:30 – 9:15 pm`)).toBeVisible();
  await expect(shownText(guest, "6:00")).toHaveCount(0);
  await editEvent(team, event, "When & Where");
  await expect(field(team, "Start Time")).toHaveValue("19:30");
  await expect(field(team, "End Time")).toHaveValue("21:15");
});

test("an Event moves to another date", async ({ openAs }) => {
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title: newTitle("Date") });
  const [before, after] = await Promise.all(
    [30, 37].map(async (days) => dayText(await localDate(team, days)))
  );
  await guest.goto(event);
  await expect(shownText(guest, `${before}, 6:00 – 8:00 pm`)).toBeVisible();

  await editEvent(team, event, "When & Where");
  await fillStart(team, { inDays: 37, at: "18:00" });
  await next(team);
  await expect(shownText(team, "End must be after the start")).toBeVisible();
  await onStep(team, "When & Where");
  await fillEnd(team, { inDays: 37, at: "20:00" });
  await saveChanges(team, event);

  await guest.reload();
  await expect(shownText(guest, `${after}, 6:00 – 8:00 pm`)).toBeVisible();
});

test("a renamed Event is found by its new title", async ({ openAs }) => {
  const [oldTitle, title] = [newTitle("Before"), newTitle("After")];
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title: oldTitle });
  await openEvent(guest, oldTitle);

  await editEvent(team, event);
  await textbox(team, "Title").fill(title);
  await textbox(team, "Description").fill("Now with supper.");
  await saveChanges(team, event);

  await openEvent(guest, title);
  await expect(shownText(guest, "Now with supper.")).toBeVisible();
  await guest.goto(`/?q=${encodeURIComponent(oldTitle)}`);
  await expect(shownText(guest, "No results found")).toBeVisible();
});

test("a guest sees an Event's new location", async ({ openAs }) => {
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title: newTitle("Place") });
  await guest.goto(event);
  await expect(shownText(guest, "Parish hall")).toBeVisible();

  await editEvent(team, event, "When & Where");
  await textbox(team, "Location").fill("The new annex");
  await saveChanges(team, event);

  await guest.reload();
  await expect(shownText(guest, "The new annex")).toBeVisible();
  await expect(guest.getByText("Parish hall")).toHaveCount(0);
});

test("price and spots change", async ({ openAs }) => {
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, {
    title: newTitle("Price"),
    price: "10",
    spots: 20,
  });
  const spots = guest.getByText(/\/ \d+ spots/).filter({ visible: true });
  await guest.goto(event);
  await expect(spots).toContainText("/ 20 spots");
  await expect(shownText(guest, "$10.00")).toBeVisible();

  await editEvent(team, event, "Registration");
  await expect(textbox(team, "Price (optional)")).toHaveValue("10.00");
  await textbox(team, "Price (optional)").fill("15.50");
  await field(team, "Spots available (optional)").fill("25");
  await saveChanges(team, event);

  await guest.reload();
  await expect(spots).toContainText("/ 25 spots");
  await expect(shownText(guest, "$15.50")).toBeVisible();
});

test("turning registration off keeps people as saved", async ({ openAs }) => {
  const title = newTitle("Open door");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, { title, registration: true });
  await member.goto(event);
  await register(member, title);

  await editEvent(team, event, "Registration");
  await registrationSwitch(team).click();
  await saveChanges(team, event);
  await member.reload();
  await expect(
    member.getByRole("button", { name: "Saved", exact: true })
  ).toBeVisible();

  await editEvent(team, event, "Registration");
  await registrationSwitch(team).click();
  await saveChanges(team, event);
  await member.reload();
  await expect(
    member.getByRole("button", { name: "Register", exact: true })
  ).toBeVisible();
});

test("questions are added, changed, moved and removed", async ({ openAs }) => {
  const title = newTitle("Questions");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, {
    title,
    questions: [{ label: "Your age?" }, { label: "Your suburb?" }],
  });

  await editEvent(team, event, "Questions");
  await team.getByRole("button", { name: "Edit question 1" }).click();
  const drawer = team.getByRole("dialog", { name: "Edit question" });
  await drawer.getByRole("textbox", { name: "Question" }).fill("Your year?");
  await drawer.getByRole("button", { name: "Save changes" }).click();
  await drawer.waitFor({ state: "hidden" });
  await addQuestion(team, { label: "Need a lift?" });
  // Year, suburb, lift; then year, lift, suburb; then without the suburb.
  await team.getByRole("button", { name: "Move question 3 up" }).click();
  await team.getByRole("button", { name: "Remove question 3" }).click();
  await team.getByRole("button", { name: "Move question 2 up" }).click();
  await saveChanges(team, event);

  await member.goto(event);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(
    member.getByRole("button", { name: "Register", exact: true }),
    form
  );
  await expect(form.locator("label")).toHaveText([
    "Need a lift?",
    "Your year?",
  ]);
});

test("a question someone answered is locked", async ({ openAs }) => {
  const title = newTitle("Answered");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, {
    title,
    questions: [{ label: "What will you bring?" }],
  });
  await member.goto(event);
  await register(member, title, { "What will you bring?": "Koshari" });

  await editEvent(team, event, "Questions");
  await expect(
    shownText(team, "People have already registered.")
  ).toBeVisible();
  for (const name of ["Edit question 1", "Remove question 1"])
    await expect(team.getByRole("button", { name })).toBeDisabled();
  await team.getByRole("button", { name: "Add question" }).click();
  const drawer = team.getByRole("dialog", { name: "Add question" });
  await expect(drawer.getByRole("switch", { name: "Required" })).toBeDisabled();
  await drawer.getByRole("button", { name: "Cancel" }).click();
  await drawer.waitFor({ state: "hidden" });
  await addQuestion(team, { label: "Need a lift?" });
  await saveChanges(team, event);

  // Their answer is still there.
  await team.getByRole("link", { name: "View responses" }).click();
  await expect(team.getByRole("row", { name: /Sara Hanna/ })).toContainText(
    "Koshari"
  );
});

test("a published Event keeps its Church and Category", async ({ openAs }) => {
  const team = await openAs("churchTeam");
  const event = await newEvent(team, { title: newTitle("Fixed") });
  await editEvent(team, event);
  for (const name of ["Church", "Category"])
    await expect(team.getByRole("combobox", { name })).toBeDisabled();
});

test("leaving without saving changes nothing", async ({ openAs }) => {
  const title = newTitle("Unsaved");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title });
  await editEvent(team, event);
  await textbox(team, "Title").fill("Half typed");
  await expect(shownText(team, "Unsaved changes")).toBeVisible();
  await goToStep(team, "Registration");
  await team.goto("/");

  await guest.goto(event);
  await expect(
    guest.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();
});

test("editing from another time zone doesn't move an Event", async ({
  openAs,
}) => {
  const title = newTitle("Travelling");
  const [team, away, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("churchTeam", { timezoneId: "Australia/Perth" }),
    openAs("guest"),
  ]);
  const event = await newEvent(team, { title });
  const day = dayText(await localDate(team, 30));

  await editEvent(away, event);
  await textbox(away, "Title").fill(`${title} again`);
  await saveChanges(away, event);

  await guest.goto(event);
  await expect(
    guest.getByRole("heading", { level: 1, name: `${title} again` })
  ).toBeVisible();
  await expect(shownText(guest, `${day}, 6:00 – 8:00 pm`)).toBeVisible();
});

test("a save without a connection says so, and can be made again", async ({
  browser,
  openAs,
}) => {
  // Not from openAs: the browser logs every request that fails.
  const context = await browser.newContext({
    storageState: sessionFile("churchTeam"),
  });
  await stubVercelScripts(context);
  const team = await context.newPage();
  const event = await newEvent(team, { title: newTitle("Offline") });
  await editEvent(team, event, "When & Where");
  await textbox(team, "Location").fill("The new annex");
  await goToStep(team, "Review");

  await context.setOffline(true);
  const save = team.getByRole("button", { name: "Save Changes" });
  await save.click();
  await expect(
    shownText(team, "Check your connection and try again.")
  ).toBeVisible();
  await expect(shownText(team, "The new annex")).toBeVisible();

  await context.setOffline(false);
  await save.click();
  await expect(team).toHaveURL(event);
  await context.close();
  const guest = await openAs("guest");
  await guest.goto(event);
  await expect(shownText(guest, "The new annex")).toBeVisible();
});
