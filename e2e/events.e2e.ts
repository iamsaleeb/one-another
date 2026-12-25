import { expect, test } from "./fixtures";
import { openEvent, tapUntil } from "./steps";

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
  // New on every attempt: a retry shares the database.
  const title = `E2E Bible Study ${Date.now()}`;
  const page = await openAs("churchTeam");
  await page.goto("/");
  const newEvent = page.getByRole("menuitem", { name: "New Event" });
  await tapUntil(page.getByRole("button", { name: "Create new" }), newEvent);
  await newEvent.click();

  const next = page.getByRole("button", { name: "Next", exact: true });
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page
    .getByRole("textbox", { name: "Description" })
    .fill("Written by a browser test.");
  await page.getByRole("combobox", { name: "Category" }).click();
  await page.getByRole("option", { name: "Bible Study" }).click();
  await page.getByRole("combobox", { name: "Church" }).click();
  await page.getByRole("option", { name: /^St\. Mary/ }).click();
  await next.click();

  // In the browser's time zone, which needn't be this machine's.
  const date = await page.evaluate(() => {
    const day = new Date();
    day.setDate(day.getDate() + 30);
    // en-CA writes YYYY-MM-DD.
    return day.toLocaleDateString("en-CA");
  });
  // Date and time inputs have no role.
  const field = (label: string) =>
    page.getByLabel(label, { exact: true }).filter({ visible: true });
  await field("Start Date").fill(date);
  await field("Start Time").fill("18:00");
  await field("End Date").fill(date);
  await field("End Time").fill("20:00");
  await page.getByRole("textbox", { name: "Location" }).fill("Parish hall");
  await next.click();

  // Registration: nothing to change.
  await expect(field("Start Date")).toHaveCount(0);
  await next.click();

  await page.getByRole("button", { name: "Publish Event" }).click();
  await page
    .getByRole("alertdialog", { name: "Publish this event?" })
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(page).toHaveURL(/\/events\/(?!create)[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();

  // Finds it by searching Home, and waits for its heading.
  await openEvent(await openAs("guest"), title);
});
