import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  choose,
  newTitle,
  openEvent,
  publishEvent,
  shownText,
  startNew,
  tapUntil,
} from "./steps";

test("a member registers for an Event, then cancels", async ({ openAs }) => {
  const title = "Deacons Training Day";
  const page = await openAs("member");
  await openEvent(page, title);
  const register = page.getByRole("button", { name: "Register", exact: true });
  const registered = page.getByRole("button", {
    name: "Registered",
    exact: true,
  });
  const yours = page.getByRole("dialog", { name: "Your Registration" });
  const form = page.getByRole("dialog", {
    name: new RegExp(`^Register for ${title}`),
  });
  const cancel = async () => {
    await tapUntil(registered, yours);
    await yours.getByRole("button", { name: "Cancel registration" }).click();
    // Disabled until the server answers.
    await expect(register).toBeEnabled();
  };

  // A retry shares the database, where the first attempt may have left them
  // registered.
  await expect(register.or(registered)).toBeVisible();
  if (await registered.isVisible()) await cancel();

  await tapUntil(register, form);
  await form
    .getByRole("textbox", { name: "Phone number" })
    .fill("0491 570 006");
  await form.getByRole("button", { name: "Register" }).click();
  // Disabled until the server answers.
  await expect(registered).toBeEnabled();

  const event = page.url();
  await page.goto("/my-events");
  const tab = page.getByRole("tab", { name: "Registered" });
  // Upcoming, which shows first, lists the Event too: look only in this panel.
  const panel = page.getByRole("tabpanel", { name: "Registered" });
  await tapUntil(tab, panel);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByRole("link", { name: title })).toBeVisible();

  await page.goto(event);
  await cancel();
  await page.reload();
  await expect(register).toBeEnabled();
});

test("Church Team publishes an Event a guest can open", async ({ openAs }) => {
  const title = newTitle("Bible Study");
  const page = await openAs("churchTeam");
  await startNew(page, "Event");
  await publishEvent(page, { title });

  // Finds it by searching Home, and waits for its heading.
  await openEvent(await openAs("guest"), title);
});

test("a guest sees an edit to a published Event", async ({ openAs }) => {
  const title = newTitle("Edited");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  await startNew(team, "Event");
  const event = await publishEvent(team, { title });
  // Opened before the edit too, so a page kept from then would show.
  await guest.goto(event);
  await expect(shownText(guest, "Parish hall")).toBeVisible();

  await team.getByRole("link", { name: "Edit event" }).click();
  await team.getByRole("heading", { level: 1, name: "Edit Event" }).waitFor();
  const next = team.getByRole("button", { name: "Next", exact: true });
  await next.click();
  await team.getByRole("textbox", { name: "Location" }).fill("The new annex");
  await next.click();
  await team.getByRole("switch", { name: "Requires Registration" }).waitFor();
  await next.click();
  await team.getByRole("button", { name: "Save Changes" }).click();
  await expect(team).toHaveURL(event);

  await guest.reload();
  await expect(shownText(guest, "The new annex")).toBeVisible();
  await expect(guest.getByText("Parish hall")).toHaveCount(0);
});

test("going back from Review keeps what was entered", async ({ openAs }) => {
  const page = await openAs("churchTeam");
  const next = page.getByRole("button", { name: "Next", exact: true });
  const back = page.getByRole("button", { name: "Back", exact: true });
  const field = (label: string) =>
    page.getByLabel(label, { exact: true }).filter({ visible: true });
  await startNew(page, "Event");
  await page.getByRole("textbox", { name: "Title" }).fill(newTitle("Back"));
  await page.getByRole("textbox", { name: "Description" }).fill("A test.");
  await choose(page, "Category", /^Bible Study$/);
  await choose(page, "Church", /^St\. Mary/);
  await next.click();
  const date = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 30);
    return day.toLocaleDateString("en-CA");
  });
  await field("Start Date").fill(date);
  await field("Start Time").fill("18:00");
  await field("End Date").fill(date);
  await field("End Time").fill("20:00");
  await page.getByRole("textbox", { name: "Location" }).fill("Parish hall");
  await next.click();
  await page.getByRole("switch", { name: "Requires Registration" }).waitFor();
  await next.click();
  await page.getByRole("button", { name: "Publish Event" }).waitFor();

  await back.click();
  await page.getByRole("switch", { name: "Requires Registration" }).waitFor();
  await back.click();
  await expect(field("Start Time")).toHaveValue("18:00");
  await expect(field("End Time")).toHaveValue("20:00");
  await expect(page.getByRole("textbox", { name: "Location" })).toHaveValue(
    "Parish hall"
  );
});

test("a draft waits for its author, and no one else sees it", async ({
  openAs,
}) => {
  const title = newTitle("Draft");
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await team.getByRole("textbox", { name: "Title" }).fill(title);
  // A draft has to belong to a Church. The rest can wait.
  await choose(team, "Church", /^St\. Mary/);
  // It saves itself: nothing here is tapped to save it.
  await expect(shownText(team, "Progress saved")).toBeVisible();

  await team.goto("/manage/events");
  // Without a date it comes last, and the list loads more as it is scrolled.
  const card = team.getByRole("link", { name: title });
  await expect(async () => {
    await team.getByRole("main").getByRole("link").last().hover();
    await expect(card).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await card.click();
  await expect(shownText(team, "This event is a draft.")).toBeVisible();
  const draft = team.url();
  await team.getByRole("link", { name: "Edit event" }).click();
  await team.getByRole("heading", { level: 1, name: "Edit Event" }).waitFor();
  await expect(team.getByRole("textbox", { name: "Title" })).toHaveValue(title);

  const guest = await openAs("guest");
  await guest.goto(`/?q=${encodeURIComponent(title)}`);
  await expect(shownText(guest, "No results found")).toBeVisible();
  // What the server sends, not what the page shows: a missing page found while
  // streaming makes React report an error, though people see the right screen.
  const sentTo = async (page: Page) => (await page.request.get(draft)).text();
  expect(await sentTo(team)).toContain(title);
  expect(await sentTo(guest)).not.toContain(title);
});

test("answers reach the Event's team, and cancelling reaches who registered", async ({
  openAs,
}) => {
  const title = newTitle("Cancelled");
  const question = "What will you bring?";
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  await startNew(team, "Event");
  const event = await publishEvent(team, { title, question });

  await openEvent(member, title);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(
    member.getByRole("button", { name: "Register", exact: true }),
    form
  );
  await form.getByRole("textbox", { name: question }).fill("A pot of koshari");
  await form.getByRole("button", { name: "Register" }).click();
  // Disabled until the server answers.
  await expect(
    member.getByRole("button", { name: "Registered", exact: true })
  ).toBeEnabled();

  await team.getByRole("link", { name: "View responses" }).click();
  const answers = team.getByRole("row", { name: /Sara Hanna/ });
  await expect(answers).toContainText("A pot of koshari");

  await team.goto(event);
  const dialog = team.getByRole("dialog", { name: "Cancel event" });
  await tapUntil(team.getByRole("button", { name: "Cancel event" }), dialog);
  await dialog
    .getByRole("textbox", { name: "Reason" })
    .fill("The hall is flooded.");
  await dialog.getByRole("button", { name: "Cancel event" }).click();
  await expect(shownText(team, "This event has been cancelled.")).toBeVisible();

  await member.reload();
  const notice = member
    .getByRole("alert")
    .filter({ hasText: "This event has been cancelled." });
  await expect(notice).toContainText("The hall is flooded.");
});
