// The Event form, as people fill it in: creating, publishing and editing.
import { expect, type Locator, type Page } from "@playwright/test";
import { choose } from "./steps";

// A day counted from today, and a time on it: { inDays: 30, at: "18:00" }.
export interface Moment {
  inDays: number;
  at: string;
}

export interface QuestionInput {
  label: string;
  type?:
    | "Phone number"
    | "Short text"
    | "Long text"
    | "Yes / No"
    | "Multiple choice";
  options?: string[];
  required?: boolean;
}

export interface EventInput {
  title: string;
  description?: string;
  category?: "Bible Study" | "Youth Meeting" | "Servants Meeting" | "Camp";
  church?: RegExp;
  // Added from a Series, which decides the Church.
  inSeries?: boolean;
  // Opened from an Organiser, which has filled in the Church.
  fixedHost?: boolean;
  starts?: Moment;
  ends?: Moment;
  location?: string;
  price?: string;
  // Also on when there are spots or questions.
  registration?: boolean;
  spots?: number;
  // A Camp's only: people choose their days.
  partialDays?: boolean;
  questions?: QuestionInput[];
  // A Camp's only: what is on, all on its first day.
  agenda?: string[];
}

type Step =
  | "Basics"
  | "When & Where"
  | "Registration"
  | "Questions"
  | "Camp Details"
  | "Review";

const STARTS: Moment = { inDays: 30, at: "18:00" };
const ENDS: Moment = { inDays: 30, at: "20:00" };

// Date and time inputs have no role.
export function field(page: Page, label: string): Locator {
  return page.getByLabel(label, { exact: true }).filter({ visible: true });
}

export function textbox(page: Page, name: string): Locator {
  return page.getByRole("textbox", { name });
}

export async function next(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

// "Step 2 of 5 — When & Where"
function progress(page: Page): Locator {
  return page.getByText(/^Step \d+ of \d+ — /).filter({ visible: true });
}

export async function onStep(page: Page, step: Step): Promise<void> {
  await expect(progress(page)).toHaveText(new RegExp(`— ${step}$`));
}

// Taps Next until the form is on `step`. A tap can come before React is
// listening, or while the card still grows from the last change, which moves the
// button away under it. So it is made again, but only if the form hasn't moved on
// in a time that is long for the slowest browser.
export async function goToStep(page: Page, step: Step): Promise<void> {
  await expect(async () => {
    for (;;) {
      const shown = (await progress(page).textContent({ timeout: 2000 })) ?? "";
      if (shown.endsWith(`— ${step}`)) return;
      await page
        .getByRole("button", { name: "Next", exact: true })
        .click({ timeout: 1000 });
      await expect(progress(page)).not.toHaveText(shown, { timeout: 5000 });
    }
  }).toPass({ timeout: 25_000 });
}

// YYYY-MM-DD in the browser's time zone, which needn't be this machine's.
export function localDate(page: Page, inDays: number): Promise<string> {
  return page.evaluate((days) => {
    const day = new Date();
    day.setDate(day.getDate() + days);
    // en-CA writes YYYY-MM-DD.
    return day.toLocaleDateString("en-CA");
  }, inDays);
}

// "Sat 30 Jan", as an Event page writes 2027-01-30.
export function dayText(date: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).formatToParts(new Date(`${date}T12:00:00Z`));
  return ["weekday", "day", "month"]
    .map((type) => parts.find((p) => p.type === type)?.value)
    .join(" ");
}

export async function fillBasics(
  page: Page,
  {
    title,
    description = "Written by a browser test.",
    category = "Bible Study",
    church = /^St\. Mary/,
    inSeries,
    fixedHost,
  }: EventInput
): Promise<void> {
  await textbox(page, "Title").fill(title);
  await textbox(page, "Description").fill(description);
  await choose(page, "Category", new RegExp(`^${category}$`));
  if (!inSeries && !fixedHost) await choose(page, "Church", church);
}

export async function fillStart(page: Page, { inDays, at }: Moment) {
  await field(page, "Start Date").fill(await localDate(page, inDays));
  await field(page, "Start Time").fill(at);
}

export async function fillEnd(page: Page, { inDays, at }: Moment) {
  await field(page, "End Date").fill(await localDate(page, inDays));
  await field(page, "End Time").fill(at);
}

export async function fillWhenWhere(
  page: Page,
  { starts = STARTS, ends = ENDS, location = "Parish hall" }: EventInput
): Promise<void> {
  await fillStart(page, starts);
  await fillEnd(page, ends);
  await textbox(page, "Location").fill(location);
}

export function registrationSwitch(page: Page): Locator {
  return page.getByRole("switch", { name: "Requires Registration" });
}

export async function addQuestion(
  page: Page,
  { label, type = "Short text", options = [], required = false }: QuestionInput
): Promise<void> {
  await page.getByRole("button", { name: "Add question" }).click();
  const drawer = page.getByRole("dialog", { name: "Add question" });
  await drawer.getByRole("textbox", { name: "Question" }).fill(label);
  if (type !== "Short text")
    await choose(page, "Answer type", new RegExp(`^${type}$`));
  for (const [i, option] of options.entries()) {
    const input = drawer.getByRole("textbox", { name: `Option ${i + 1}` });
    if (!(await input.isVisible()))
      await drawer.getByRole("button", { name: "Add option" }).click();
    await input.fill(option);
  }
  if (required) await drawer.getByRole("switch", { name: "Required" }).click();
  await drawer.getByRole("button", { name: "Add question" }).click();
  await drawer.waitFor({ state: "hidden" });
}

// Fills in the form, which the caller has opened, up to its Review step.
export async function fillToReview(
  page: Page,
  input: EventInput
): Promise<void> {
  const { category, price, spots, partialDays } = input;
  const { questions = [], agenda = [] } = input;
  const isCamp = category === "Camp";
  const registers =
    input.registration ?? (spots !== undefined || questions.length > 0);

  await fillBasics(page, input);
  await goToStep(page, "When & Where");
  await fillWhenWhere(page, input);
  await goToStep(page, "Registration");
  if (price) await textbox(page, "Price (optional)").fill(price);
  // A Camp's is always on.
  if (registers && !isCamp) await registrationSwitch(page).click();
  if (spots !== undefined)
    await field(page, "Spots available (optional)").fill(String(spots));
  if (partialDays)
    await page
      .getByRole("switch", { name: "Allow partial attendance" })
      .click();
  if (registers || isCamp) {
    await goToStep(page, "Questions");
    for (const question of questions) await addQuestion(page, question);
  }
  if (isCamp) {
    await goToStep(page, "Camp Details");
    for (const [i, title] of agenda.entries()) {
      await page.getByRole("button", { name: "Add Agenda Item" }).click();
      await textbox(page, "Title").nth(i).fill(title);
    }
  }
  await goToStep(page, "Review");
}

// The dialog's button, which is what publishes.
export async function askToPublish(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Publish Event" }).click();
  return page
    .getByRole("alertdialog", { name: "Publish this event?" })
    .getByRole("button", { name: "Publish", exact: true });
}

// Waits for the page of an Event just published, and returns its address.
export async function published(page: Page, title: string): Promise<string> {
  await expect(page).toHaveURL(/\/events\/(?!create)[^/]+$/);
  await expect(
    page.getByRole("heading", { level: 1, name: title })
  ).toBeVisible();
  return page.url();
}

// From the Review step.
export async function publish(page: Page, title: string): Promise<string> {
  await (await askToPublish(page)).click();
  return published(page, title);
}

// Fills in the form, which the caller has opened, and publishes. Returns the
// address of the Event's page, which is then open.
export async function publishEvent(
  page: Page,
  input: EventInput
): Promise<string> {
  await fillToReview(page, input);
  return publish(page, input.title);
}

// Opens the Event's form at `step`.
export async function editEvent(
  page: Page,
  event: string,
  step: Step = "Basics"
): Promise<void> {
  await page.goto(event);
  await page.getByRole("link", { name: "Edit event" }).click();
  await page.getByRole("heading", { level: 1, name: "Edit Event" }).waitFor();
  await goToStep(page, step);
}

// From any step of a published Event's form, back to its page.
export async function saveChanges(page: Page, event: string): Promise<void> {
  await goToStep(page, "Review");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page).toHaveURL(event);
}
