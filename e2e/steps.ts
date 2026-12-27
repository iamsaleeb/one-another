// Steps several journeys share.
import { expect, type Locator, type Page } from "@playwright/test";

// The code the server accepts when OTP_DEV_BYPASS is on.
export const CODE = "00000000";

// From the sign-in form, which the caller has opened. Returns once the code is
// typed; the form submits itself.
export async function signIn(page: Page, email: string): Promise<void> {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  // The only textbox on this step.
  await page.getByRole("textbox").fill(CODE);
}

// Signs in as someone new, through to Home.
export async function signUp(
  page: Page,
  email: string,
  name: string
): Promise<void> {
  await page.goto("/login");
  await signIn(page, email);
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByRole("textbox", { name: "Full name" }).fill(name);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Complete profile" }).click();
  await expect(page).toHaveURL("/");
}

// A server-rendered control does nothing when tapped before React is listening,
// so after a full page load, tap until what it opens shows. Never taps while that
// shows, so a second tap can't close it again.
export async function tapUntil(control: Locator, shows: Locator) {
  await expect(async () => {
    if (!(await shows.isVisible())) await control.click({ timeout: 1000 });
    await expect(shows).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

// Text a person can see: Next streams content in hidden, and keeps pages that
// were left in the document.
export function shownText(page: Page, text: string): Locator {
  return page.getByText(text).filter({ visible: true });
}

export async function openEvent(page: Page, title: string): Promise<void> {
  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("heading", { level: 1, name: title }).waitFor();
}

// New on every attempt: a retry shares the database.
export function newTitle(what: string): string {
  return `E2E ${what} ${Date.now()}`;
}

// From Home's create menu to an empty form.
export async function startNew(
  page: Page,
  what: "Event" | "Series"
): Promise<void> {
  await page.goto("/");
  const item = page.getByRole("menuitem", { name: `New ${what}` });
  await tapUntil(page.getByRole("button", { name: "Create new" }), item);
  await item.click();
  await page
    .getByRole("heading", { level: 1, name: `Create ${what}` })
    .waitFor();
}

export async function choose(page: Page, field: string, option: RegExp) {
  await page.getByRole("combobox", { name: field }).click();
  await page.getByRole("option", { name: option }).click();
}

// Creates a Series, and returns the address of its page, which is then open.
export async function createSeries(page: Page, name: string): Promise<string> {
  await startNew(page, "Series");
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await page
    .getByRole("textbox", { name: "Description" })
    .fill("Written by a browser test.");
  await choose(page, "Category", /^Bible Study$/);
  await choose(page, "Church", /^St\. Mary/);
  await choose(page, "Cadence", /^Weekly$/);
  await page.getByRole("textbox", { name: "Location" }).fill("Parish hall");
  await page.getByRole("button", { name: "Create Series" }).click();
  await page.getByRole("heading", { level: 1, name }).waitFor();
  return page.url();
}

// From a Series' page to an empty form for a session of it. The heading is the
// form's own: while it loads, the page says "Create Event".
export async function startSession(page: Page): Promise<void> {
  await page.getByRole("link", { name: "Add Session" }).click();
  await page.getByRole("heading", { level: 1, name: "Add Session" }).waitFor();
}

interface NewEvent {
  title: string;
  // Asked of everyone who registers. Without one, there is no registration.
  question?: string;
  // Added from a Series, which decides the Church.
  inSeries?: boolean;
}

// Fills in the Event wizard, which the caller has opened, and publishes.
// Returns the address of the Event's page, which is then open.
export async function publishEvent(
  page: Page,
  { title, question, inSeries }: NewEvent
): Promise<string> {
  const next = page.getByRole("button", { name: "Next", exact: true });
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page
    .getByRole("textbox", { name: "Description" })
    .fill("Written by a browser test.");
  await choose(page, "Category", /^Bible Study$/);
  if (!inSeries) await choose(page, "Church", /^St\. Mary/);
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

  const registration = page.getByRole("switch", {
    name: "Requires Registration",
  });
  await registration.waitFor();
  if (question) await registration.click();
  await next.click();

  if (question) {
    await page.getByRole("button", { name: "Add question" }).click();
    const drawer = page.getByRole("dialog", { name: "Add question" });
    await drawer.getByRole("textbox", { name: "Question" }).fill(question);
    await drawer.getByRole("button", { name: "Add question" }).click();
    await drawer.waitFor({ state: "hidden" });
    await next.click();
  }

  await page.getByRole("button", { name: "Publish Event" }).click();
  await page
    .getByRole("alertdialog", { name: "Publish this event?" })
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(page).toHaveURL(/\/events\/(?!create)[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();
  return page.url();
}
