import type { Page } from "@playwright/test";
import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import {
  cancelEvent,
  newPerson,
  newTitle,
  openTab,
  register,
  shownText,
  startNew,
  tapUntil,
} from "./steps";

// Does `act`, and waits until the server has answered it.
async function saved(page: Page, act: () => Promise<void>): Promise<void> {
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.ok()
  );
  await act();
  await (await answer).finished();
}

test("the Inbox is read once it is opened", async ({ openAs }) => {
  const title = newTitle("Read");
  const team = await openAs("churchTeam");
  const person = await newPerson(openAs, "Marina Botros");
  await startNew(team, "Event");
  const event = await publishEvent(team, { title, registration: true });
  await person.goto(event);
  await register(person, title);
  await cancelEvent(team, event, "The hall is flooded.");

  await expect(async () => {
    await person.goto("/inbox");
    await expect(person.getByRole("link", { name: title })).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 15_000 });
  await expect(await openTab(person, "Unread")).toContainText(
    "No unread notifications"
  );
  // What the server holds, not what the list shows meanwhile.
  await expect(async () => {
    const sent = await (await person.request.get("/inbox")).text();
    expect(sent).toContain(title);
    expect(sent).not.toMatch(/readAt\\?":null/);
  }).toPass({ timeout: 15_000 });
});

test("a profile is edited, and its phone fills in a form", async ({
  openAs,
}) => {
  const title = newTitle("Asks for a phone");
  const team = await openAs("churchTeam");
  const person = await newPerson(openAs, "Bishoy Old");
  await person.goto("/profile");
  await person.getByRole("link", { name: "Edit Profile" }).click();
  await person.getByRole("textbox", { name: "Full name" }).fill("Bishoy New");
  await person.getByRole("textbox", { name: /Phone/ }).fill("0491 570 006");
  const year = person.getByRole("combobox", { name: /year/i });
  await tapUntil(person.getByRole("button", { name: /Date of birth/ }), year);
  await year.selectOption("1990");
  await person.getByRole("button", { name: /January 15/ }).click();
  await person.getByRole("button", { name: "Save" }).click();
  await expect(person).toHaveURL("/profile");
  await person.reload();
  await expect(
    person.getByRole("heading", { level: 1, name: "Bishoy New" })
  ).toBeVisible();
  await expect(shownText(person, "0491 570 006")).toBeVisible();
  await expect(shownText(person, "15 January 1990")).toBeVisible();

  await startNew(team, "Event");
  const event = await publishEvent(team, {
    title,
    questions: [{ label: "Your phone", type: "Phone number" }],
  });
  await person.goto(event);
  const form = person.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(
    person.getByRole("button", { name: "Register", exact: true }),
    form
  );
  await expect(form.getByRole("textbox", { name: "Your phone" })).toHaveValue(
    "0491 570 006"
  );
});

test("notification settings are kept", async ({ openAs }) => {
  const person = await newPerson(openAs, "Irini Magdy");
  await person.goto("/profile/notifications");
  const setting = (name: string) =>
    person.getByRole("switch", { name, exact: true });
  for (const name of ["Event Reminders", "New Church Events"]) {
    await expect(setting(name)).toBeChecked();
    await saved(person, async () => {
      await expect(async () => {
        // Long enough for a slow browser: a tap that lands after its limit is
        // made again, which turns the setting back on.
        await setting(name).click({ timeout: 5000 });
        await expect(setting(name)).not.toBeChecked({ timeout: 5000 });
      }).toPass({ timeout: 20_000 });
    });
  }
  await person.reload();
  await expect(setting("Event Cancellations")).toBeChecked();
  await expect(setting("Event Reminders")).not.toBeChecked();
  await expect(setting("New Church Events")).not.toBeChecked();
});
