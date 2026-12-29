import { publishEvent } from "./event-form";
import { expect, test } from "./fixtures";
import { newTitle, openEvent, shownText, startNew, tapUntil } from "./steps";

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
  const event = await publishEvent(team, {
    title,
    questions: [{ label: question }],
  });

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
