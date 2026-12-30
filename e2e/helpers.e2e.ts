import type { Page } from "@playwright/test";
import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import {
  askToHelp,
  chooseMore,
  createSeries,
  newPerson,
  newTitle,
  openEvent,
  openTab,
  register,
  startNew,
  startSession,
  tapUntil,
} from "./steps";

// A request can't be approved twice, and a retry shares the database, where
// the first attempt may have left one pending or approved. So a retry asks
// about another St. George Event.
const EVENTS = [
  "New Servants Orientation Evening",
  'Parish Day Retreat — "Stillness & the City"',
];

test("an admin approves a request to help, then takes the access back", async ({
  openAs,
}, testInfo) => {
  const title = EVENTS[testInfo.retry];
  const [member, admin] = await Promise.all([
    openAs("member"),
    openAs("churchAdmin"),
  ]);

  await openEvent(member, title!);
  await askToHelp(member, member.url());

  await openEvent(admin, title!);
  await chooseMore(admin, /^Manage helpers/);
  await admin.getByRole("link", { name: /Sara Hanna/ }).click();
  await admin.getByRole("button", { name: "Approve", exact: true }).click();
  const confirm = admin.getByRole("alertdialog", { name: "Approve request?" });
  await expect(
    confirm.getByRole("radio", { name: /Event Helper/ })
  ).toBeChecked();
  await confirm.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(admin).toHaveURL(/\/helpers$/);

  // What the server saved, not what the list showed before approving.
  await admin.reload();
  const tab = admin.getByRole("tab", { name: "People" });
  const people = admin.getByRole("tabpanel", { name: "People" });
  await tapUntil(tab, people);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(people.getByRole("link", { name: /Sara Hanna/ })).toBeVisible();

  await member.reload();
  // Only those who can see the Event's attendees get this link. Checked before
  // the menu opens, which hides the rest of the page from roles.
  const responses = member.getByRole("link", { name: "View responses" });
  await expect(responses).toBeVisible();
  await chooseMore(member, "View my access");
  await expect(
    member.getByRole("dialog", { name: "Access granted" }).getByRole("alert")
  ).toContainText("Approved as Event Helper");

  await people.getByRole("link", { name: /Sara Hanna/ }).click();
  await admin.getByRole("button", { name: "Revoke access" }).click();
  await admin
    .getByRole("alertdialog", { name: "Revoke access?" })
    .getByRole("button", { name: "Revoke", exact: true })
    .click();
  await expect(admin).toHaveURL(/\/helpers$/);

  await member.reload();
  // Shown to those without a role, so the page is ready to be judged.
  await expect(
    member.getByRole("button", { name: "Register", exact: true })
  ).toBeVisible();
  await expect(responses).toHaveCount(0);
});

// From the page at `address` to who has asked to help there.
async function openHelpers(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await chooseMore(page, /^Manage helpers/);
  await expect(page).toHaveURL(/\/helpers$/);
}

// Whether the menu of the page that is open offers to help.
async function canAskToHelp(page: Page): Promise<void> {
  await tapUntil(
    page.getByRole("button", { name: "More options" }),
    page.getByRole("menuitem", { name: "Help out" })
  );
}

test("a request to help is denied", async ({ openAs }) => {
  const title = newTitle("Denied");
  const team = await openAs("churchTeam");
  const person = await newPerson(openAs, "Kyrillos Adel");
  await startNew(team, "Event");
  const event = await publishEvent(team, { title });
  await askToHelp(person, event);

  await openHelpers(team, event);
  const request = team.getByRole("link", { name: /Kyrillos Adel/ });
  await request.click();
  const dialog = team.getByRole("alertdialog", { name: "Deny request?" });
  await tapUntil(
    team.getByRole("button", { name: "Deny", exact: true }),
    dialog
  );
  await dialog.getByRole("button", { name: "Deny" }).click();
  await expect(team).toHaveURL(/\/helpers$/);
  await team.reload();
  await expect(await openTab(team, "Requests")).toContainText(
    "No pending requests"
  );
  await openTab(team, "History");
  await expect(request).toBeVisible();

  await person.reload();
  await canAskToHelp(person);
});

test("someone takes back their request to help", async ({ openAs }) => {
  const title = newTitle("Taken back");
  const team = await openAs("churchTeam");
  const person = await newPerson(openAs, "Mirette Nabil");
  await startNew(team, "Event");
  const event = await publishEvent(team, { title });
  await askToHelp(person, event);
  await openHelpers(team, event);
  await expect(team.getByRole("link", { name: /Mirette Nabil/ })).toBeVisible();

  await person.getByRole("button", { name: "Cancel request" }).click();
  // Closed once the server answers.
  await expect(person.getByRole("dialog")).toHaveCount(0);
  await person.goto(event);
  await canAskToHelp(person);
  await team.reload();
  await expect(await openTab(team, "Requests")).toContainText(
    "No pending requests"
  );
});

test("a Series' Helper sees who is coming to its sessions", async ({
  openAs,
}) => {
  const session = newTitle("Helped session");
  const [team, member] = await Promise.all([
    openAs("churchTeam"),
    openAs("member"),
  ]);
  const helper = await newPerson(openAs, "Abanoub Fayez");
  const series = await createSeries(team, newTitle("Helped"));
  await startSession(team);
  const event = await publishEvent(team, {
    title: session,
    inSeries: true,
    questions: [{ label: "What will you bring?" }],
  });
  await member.goto(event);
  await register(member, session, { "What will you bring?": "Oranges" });
  await askToHelp(helper, series);

  await openHelpers(team, series);
  await team.getByRole("link", { name: /Abanoub Fayez/ }).click();
  const confirm = team.getByRole("alertdialog", { name: "Approve request?" });
  await tapUntil(
    team.getByRole("button", { name: "Approve", exact: true }),
    confirm
  );
  await expect(
    confirm.getByRole("radio", { name: /Series Helper/ })
  ).toBeChecked();
  await confirm.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(team).toHaveURL(/\/helpers$/);

  await helper.goto(event);
  const responses = helper.getByRole("link", { name: "View responses" });
  await expect(responses).toBeVisible();
  await expect(helper.getByRole("link", { name: "Edit event" })).toHaveCount(0);
  await responses.click();
  await expect(helper.getByText("Oranges")).toBeVisible();
});
