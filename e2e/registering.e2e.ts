import type { Page } from "@playwright/test";
import { localDate, publishEvent, type EventInput } from "./event-form";
import { expect, test } from "./fixtures";
import {
  cancelEvent,
  newPerson,
  newTitle,
  openEvent,
  register,
  shownText,
  signIn,
  startNew,
  tapUntil,
} from "./steps";

async function newEvent(team: Page, input: EventInput): Promise<string> {
  await startNew(team, "Event");
  return publishEvent(team, input);
}

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const yours = (page: Page) =>
  page.getByRole("dialog", { name: "Your Registration" });

async function cancelRegistration(page: Page): Promise<void> {
  await tapUntil(button(page, "Registered"), yours(page));
  await yours(page)
    .getByRole("button", { name: "Cancel registration" })
    .click();
  // Disabled until the server answers.
  await expect(button(page, "Register")).toBeEnabled();
}

test("a member registers for an Event, then cancels", async ({ openAs }) => {
  const title = "Deacons Training Day";
  const page = await openAs("member");
  await openEvent(page, title);
  // A retry shares the database, where the first attempt may have left them
  // registered.
  const registered = button(page, "Registered");
  await expect(button(page, "Register").or(registered)).toBeVisible();
  if (await registered.isVisible()) await cancelRegistration(page);
  await register(page, title, { "Phone number": "0491 570 006" });

  const event = page.url();
  await page.goto("/my-events");
  const tab = page.getByRole("tab", { name: "Registered" });
  // Upcoming, which shows first, lists the Event too: look only in this panel.
  const panel = page.getByRole("tabpanel", { name: "Registered" });
  await tapUntil(tab, panel);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(panel.getByRole("link", { name: title })).toBeVisible();

  await page.goto(event);
  await cancelRegistration(page);
  await page.reload();
  await expect(button(page, "Register")).toBeEnabled();
});

test("each kind of question is asked, and its answer reaches the team", async ({
  openAs,
}) => {
  const title = newTitle("Asked");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, {
    title,
    questions: [
      { label: "Your mobile?", type: "Phone number" },
      { label: "Your suburb?" },
      { label: "Anything else?", type: "Long text" },
      { label: "Are you a servant?", type: "Yes / No" },
      {
        label: "How will you come?",
        type: "Multiple choice",
        options: ["Bus", "Car"],
        required: true,
      },
    ],
  });

  await member.goto(event);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(button(member, "Register"), form);
  await form.getByRole("textbox", { name: "Your mobile?" }).fill("0491570006");
  await form.getByRole("textbox", { name: "Your suburb?" }).fill("Bexley");
  await form
    .getByRole("textbox", { name: "Anything else?" })
    .fill("No nuts, please.");
  const onwards = form.getByRole("button", { name: "Continue" });
  await onwards.click();
  await form.getByRole("radio", { name: "Yes" }).click();
  await onwards.click();
  await form.getByRole("button", { name: "Register" }).click();
  await expect(shownText(member, "This field is required.")).toBeVisible();
  await form.getByRole("radio", { name: "Bus" }).click();
  await form.getByRole("button", { name: "Register" }).click();
  await expect(button(member, "Registered")).toBeEnabled();

  const answers = ["0491570006", "Bexley", "No nuts, please.", "Yes", "Bus"];
  await tapUntil(button(member, "Registered"), yours(member));
  await team.getByRole("link", { name: "View responses" }).click();
  const row = team.getByRole("row", { name: /Sara Hanna/ });
  for (const answer of answers) {
    await expect(
      yours(member).getByText(answer, { exact: true })
    ).toBeVisible();
    await expect(row.getByText(answer, { exact: true })).toBeVisible();
  }
});

test("someone changes their answers", async ({ openAs }) => {
  const title = newTitle("Changed");
  const question = "What will you bring?";
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, {
    title,
    questions: [{ label: question }],
  });
  await member.goto(event);
  await register(member, title, { [question]: "Koshari" });
  // Opened before the change too, so a page kept from then would show.
  await team.getByRole("link", { name: "View responses" }).click();
  const row = team.getByRole("row", { name: /Sara Hanna/ });
  await expect(row).toContainText("Koshari");

  await tapUntil(button(member, "Registered"), yours(member));
  await yours(member)
    .getByRole("button", { name: "Edit registration" })
    .click();
  const answer = yours(member).getByRole("textbox", { name: question });
  await expect(answer).toHaveValue("Koshari");
  await answer.fill("Basbousa");
  await yours(member).getByRole("button", { name: "Save changes" }).click();
  await yours(member).waitFor({ state: "hidden" });

  await team.reload();
  await expect(row).toContainText("Basbousa");
  await expect(row).not.toContainText("Koshari");
});

test("the last spot is taken, then given up", async ({ openAs }) => {
  const title = newTitle("One spot");
  const [team, member, other] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
    openAs("churchAdmin"),
  ]);
  const event = await newEvent(team, { title, spots: 1 });
  await member.goto(event);
  await register(member, title);

  await other.goto(event);
  await expect(button(other, "Fully booked")).toBeDisabled();
  await cancelRegistration(member);
  await other.reload();
  await register(other, title);
});

test("a spot taken meanwhile is refused", async ({ openAs }) => {
  const title = newTitle("Race");
  const [team, member, other] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
    openAs("churchAdmin"),
  ]);
  const event = await newEvent(team, { title, spots: 1 });
  await member.goto(event);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(button(member, "Register"), form);
  await other.goto(event);
  await register(other, title);

  await form.getByRole("button", { name: "Register" }).click();
  await expect(form.getByRole("alert")).toContainText("fully booked");
  await member.reload();
  await expect(button(member, "Fully booked")).toBeDisabled();
});

test("someone comes to part of a Camp", async ({ openAs }) => {
  const title = newTitle("Part");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, {
    title,
    category: "Camp",
    starts: { inDays: 30, at: "09:00" },
    ends: { inDays: 32, at: "15:00" },
    partialDays: true,
  });
  // As the form writes a day, "Sunday, 31 January", and the team's list, "Sun".
  const middle = new Date(`${await localDate(team, 31)}T12:00:00Z`);
  const weekday = (style: "long" | "short") =>
    middle.toLocaleDateString("en", { timeZone: "UTC", weekday: style });

  await member.goto(event);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(button(member, "Register"), form);
  const day = (of: typeof form) =>
    of.getByRole("checkbox", { name: new RegExp(`^${weekday("long")}`) });
  await expect(form.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await day(form).click();
  await form.getByRole("button", { name: "Register" }).click();
  await expect(button(member, "Registered")).toBeEnabled();

  const attendees = team.getByRole("dialog", { name: "1 registrant" });
  const days = attendees.getByText(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/);
  await team.reload();
  await tapUntil(button(team, "View attendees"), attendees);
  await expect(days).toHaveCount(2);
  await expect(days.filter({ hasText: weekday("short") })).toHaveCount(0);

  await tapUntil(button(member, "Registered"), yours(member));
  await yours(member)
    .getByRole("button", { name: "Edit registration" })
    .click();
  await day(yours(member)).click();
  await yours(member).getByRole("button", { name: "Save changes" }).click();
  await yours(member).waitFor({ state: "hidden" });
  await team.reload();
  await tapUntil(button(team, "View attendees"), attendees);
  await expect(days).toHaveCount(3);
});

test("a guest who taps Register comes back after signing in", async ({
  openAs,
}, testInfo) => {
  const title = newTitle("Guest");
  const team = await openAs("churchTeam");
  const event = await newEvent(team, { title, registration: true });
  const guest = await openAs("guest");
  await guest.goto(event);
  await tapUntil(
    button(guest, "Register"),
    guest.getByRole("textbox", { name: "Email" })
  );
  // A code can't be asked for twice in a row, so a retry is someone else.
  const emails = ["churchadmin4@example.com", "churchadmin5@example.com"];
  await signIn(guest, emails[testInfo.retry]!);
  await expect(guest).toHaveURL(event);
  await register(guest, title);
});

test("a member saves an Event, then doesn't", async ({ openAs }) => {
  const title = newTitle("Saved");
  const team = await openAs("churchTeam");
  // Someone new, as My Events shows only the first of many.
  const member = await newPerson(openAs, "Sherine Fahim");
  const event = await newEvent(team, { title });
  const mine = member.getByRole("main").getByRole("link", { name: title });
  await member.goto(event);
  await tapUntil(button(member, "Save"), button(member, "Saved"));
  // Disabled until the server answers.
  await expect(button(member, "Saved")).toBeEnabled();
  await member.goto("/my-events");
  await expect(mine).toBeVisible();

  await member.goto(event);
  await tapUntil(button(member, "Saved"), button(member, "Save"));
  await expect(button(member, "Save")).toBeEnabled();
  await member.goto("/my-events");
  await member.getByRole("heading", { name: "My Events" }).waitFor();
  await expect(member.getByRole("tabpanel")).toBeVisible();
  await expect(mine).toHaveCount(0);
});

test("the team sees who is coming", async ({ openAs }) => {
  const title = newTitle("Coming");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, { title, registration: true });
  await member.goto(event);
  await register(member, title);
  await expect(button(member, "View attendees")).toHaveCount(0);

  await team.reload();
  const attendees = team.getByRole("dialog", { name: "1 registrant" });
  await tapUntil(button(team, "View attendees"), attendees);
  await expect(attendees.getByRole("listitem")).toContainText("Sara Hanna");
});

test("registering for an Event cancelled meanwhile is refused", async ({
  openAs,
}) => {
  const title = newTitle("Too late");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const event = await newEvent(team, { title, registration: true });
  await member.goto(event);
  const form = member.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(button(member, "Register"), form);
  await cancelEvent(team, event, "The hall is flooded.");

  await form.getByRole("button", { name: "Register" }).click();
  await expect(form.getByRole("alert")).toContainText(
    "This event has been cancelled."
  );
  await member.reload();
  await expect(
    shownText(member, "This event has been cancelled.")
  ).toBeVisible();
  await expect(button(member, "Registered")).toHaveCount(0);
});
