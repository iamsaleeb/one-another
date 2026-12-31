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

// Opens an Event from Manage, where a draft can be reached.
export async function openInManage(page: Page, title: string): Promise<void> {
  await page.goto("/manage/events");
  const card = page.getByRole("link", { name: title });
  // The list loads more as it is scrolled.
  await expect(async () => {
    await page.getByRole("main").getByRole("link").last().hover();
    await expect(card).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 25_000 });
  await card.click();
  await page.getByRole("heading", { level: 1, name: title }).waitFor();
}

// Registers for the Event whose page is open. `answers` are typed ones, by
// question.
export async function register(
  page: Page,
  title: string,
  answers: Record<string, string> = {}
): Promise<void> {
  const form = page.getByRole("dialog", { name: `Register for ${title}` });
  await tapUntil(
    page.getByRole("button", { name: "Register", exact: true }),
    form
  );
  for (const [question, answer] of Object.entries(answers))
    await form.getByRole("textbox", { name: question }).fill(answer);
  await form.getByRole("button", { name: "Register" }).click();
  // Disabled until the server answers.
  await expect(
    page.getByRole("button", { name: "Registered", exact: true })
  ).toBeEnabled();
}

// Someone new, on Home. For tests that change the person: their Inbox, whom
// they follow, their settings.
export async function newPerson(
  openAs: (who: "guest") => Promise<Page>,
  name: string
): Promise<Page> {
  const page = await openAs("guest");
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await signUp(page, `person-${id}@example.com`, name);
  return page;
}

// Cancels the Event at `event`, whose page is then open.
export async function cancelEvent(
  page: Page,
  event: string,
  reason: string
): Promise<void> {
  await page.goto(event);
  const dialog = page.getByRole("dialog", { name: "Cancel event" });
  await tapUntil(page.getByRole("button", { name: "Cancel event" }), dialog);
  await dialog.getByRole("textbox", { name: "Reason" }).fill(reason);
  await dialog.getByRole("button", { name: "Cancel event" }).click();
  await expect(shownText(page, "This event has been cancelled.")).toBeVisible();
}

// Cancels the Series at `series`, whose page is then open.
export async function cancelSeries(
  page: Page,
  series: string,
  reason: string
): Promise<void> {
  await page.goto(series);
  const dialog = page.getByRole("dialog", { name: "Cancel series" });
  await tapUntil(page.getByRole("button", { name: "Cancel series" }), dialog);
  await dialog.getByRole("textbox", { name: "Reason" }).fill(reason);
  await dialog.getByRole("button", { name: "Cancel series" }).click();
  await expect(
    shownText(page, "This series has been cancelled.")
  ).toBeVisible();
}

// Whether the server says there is nothing at `path` for whoever is signed in.
// Asked for, not opened: a page found missing once it is streaming makes React
// log an error, which fails the test. Its status is 200 by then.
export async function isMissing(page: Page, path: string): Promise<boolean> {
  const sent = await (await page.request.get(path)).text();
  return sent.includes("NEXT_HTTP_ERROR_FALLBACK;404");
}

// Opens a tab of the page, and waits for what it holds.
export async function openTab(page: Page, name: string): Promise<Locator> {
  const panel = page.getByRole("tabpanel", { name });
  await tapUntil(page.getByRole("tab", { name }), panel);
  return panel;
}

export async function openChurch(page: Page, name: RegExp): Promise<void> {
  await page.goto("/churches");
  await page.getByRole("main").getByRole("link", { name }).click();
  await page.getByRole("heading", { level: 1, name }).waitFor();
}

// From the menu of the page that is open.
export async function chooseMore(page: Page, name: string | RegExp) {
  const item = page.getByRole("menuitem", { name });
  await tapUntil(page.getByRole("button", { name: "More options" }), item);
  await item.click();
}

// Asks to help with what is at `address`.
export async function askToHelp(page: Page, address: string): Promise<void> {
  await page.goto(address);
  await chooseMore(page, "Help out");
  await page
    .getByRole("dialog", { name: "Help out" })
    .getByRole("button", { name: "Send request" })
    .click();
  // Shown once the server answers with a pending request.
  await expect(
    page.getByRole("button", { name: "Cancel request" })
  ).toBeVisible();
}
