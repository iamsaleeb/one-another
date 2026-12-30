import type { Page } from "@playwright/test";
import {
  askToPublish,
  dayText,
  editEvent,
  field,
  fillBasics,
  fillEnd,
  fillStart,
  fillToReview,
  fillWhenWhere,
  goToStep,
  localDate,
  next,
  onStep,
  publish,
  published,
  publishEvent,
  registrationSwitch,
  textbox,
} from "./event-form";
import { expect, test } from "./fixtures";
import {
  choose,
  newTitle,
  openEvent,
  openInManage,
  shownText,
  startNew,
} from "./steps";

test("a published Event shows a guest what was entered", async ({ openAs }) => {
  const title = newTitle("Bible Study");
  const description = "اجتماع الشباب\nBring a Bible";
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await publishEvent(team, { title, description, price: "12.50" });

  // Finds it by searching Home, and waits for its heading.
  const guest = await openAs("guest");
  await openEvent(guest, title);
  const day = dayText(await localDate(guest, 30));
  await expect(shownText(guest, `${day}, 6:00 – 8:00 pm`)).toBeVisible();
  await expect(shownText(guest, "Parish hall")).toBeVisible();
  await expect(shownText(guest, "$12.50")).toBeVisible();
  await expect(guest.getByRole("link", { name: /^St\. Mary/ })).toBeVisible();
  // Its line break too, which toHaveText would ignore.
  expect(await shownText(guest, "اجتماع الشباب").innerText()).toBe(description);
});

test("the form refuses what can't be published", async ({ openAs }) => {
  const page = await openAs("churchTeam");
  const title = newTitle("Refused");
  await startNew(page, "Event");
  await next(page);
  await expect(shownText(page, "Title is required")).toBeVisible();
  await onStep(page, "Basics");
  await fillBasics(page, { title });
  await next(page);

  await onStep(page, "When & Where");
  await fillWhenWhere(page, { title, starts: { inDays: -1, at: "18:00" } });
  await next(page);
  await expect(shownText(page, "Date must be in the future")).toBeVisible();
  await fillStart(page, { inDays: 30, at: "18:00" });
  await fillEnd(page, { inDays: 30, at: "17:00" });
  await next(page);
  await expect(shownText(page, "End must be after the start")).toBeVisible();
  await onStep(page, "When & Where");
  await fillEnd(page, { inDays: 30, at: "20:00" });
  await next(page);
  await onStep(page, "Registration");
});

test("an Event can run past midnight, or over several days", async ({
  openAs,
}) => {
  const page = await openAs("churchTeam");
  const [first, second, third] = await Promise.all(
    [30, 31, 32].map(async (days) => dayText(await localDate(page, days)))
  );
  await startNew(page, "Event");
  await publishEvent(page, {
    title: newTitle("Vigil"),
    starts: { inDays: 30, at: "20:00" },
    ends: { inDays: 31, at: "01:00" },
  });
  await expect(
    shownText(page, `${first}, 8:00 pm – ${second}, 1:00 am`)
  ).toBeVisible();

  await startNew(page, "Event");
  await publishEvent(page, {
    title: newTitle("Conference"),
    starts: { inDays: 30, at: "09:00" },
    ends: { inDays: 32, at: "15:00" },
  });
  await expect(
    shownText(page, `${first}, 9:00 am – ${third}, 3:00 pm`)
  ).toBeVisible();
});

test("a guest in another time zone sees the times in theirs", async ({
  openAs,
}) => {
  // Two hours apart all year: neither has daylight saving.
  const team = await openAs("churchTeam", { timezoneId: "Australia/Brisbane" });
  const guest = await openAs("guest", { timezoneId: "Australia/Perth" });
  await startNew(team, "Event");
  const day = dayText(await localDate(team, 30));
  const event = await publishEvent(team, { title: newTitle("Far away") });
  await expect(shownText(team, `${day}, 6:00 – 8:00 pm`)).toBeVisible();
  await guest.goto(event);
  await expect(shownText(guest, `${day}, 4:00 – 6:00 pm`)).toBeVisible();
});

test("tapping Publish twice makes one Event", async ({ openAs }) => {
  const title = newTitle("Twice");
  const page = await openAs("churchTeam");
  await startNew(page, "Event");
  await fillToReview(page, { title });
  await (await askToPublish(page)).dblclick();
  await published(page, title);

  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await expect(page.getByRole("link", { name: title })).toHaveCount(1);
});

test("publishing while the draft is still being saved makes one Event", async ({
  openAs,
}) => {
  const title = newTitle("Slow");
  const page = await openAs("churchTeam");
  await startNew(page, "Event");
  // A slow connection: the form's first save of itself is answered only after
  // Publish is tapped.
  let answer = () => {};
  const tapped = new Promise<void>((resolve) => (answer = resolve));
  let held = false;
  await page.route("**/events/create*", async (route) => {
    if (route.request().method() === "POST" && !held) {
      held = true;
      await tapped;
    }
    await route.fallback();
  });
  await fillToReview(page, { title });
  await expect.poll(() => held).toBe(true);
  await (await askToPublish(page)).click();
  await expect(page.getByRole("button", { name: /Publishing/ })).toBeVisible();
  answer();
  await published(page, title);

  // Where a second one, a draft, would show to its author.
  await page.goto("/manage/events");
  const cards = page.getByRole("link", { name: title });
  await expect(async () => {
    await page.getByRole("main").getByRole("link").last().hover();
    await expect(cards).not.toHaveCount(0, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(cards).toHaveCount(1);
});

test("going back from Review keeps what was entered", async ({ openAs }) => {
  const page = await openAs("churchTeam");
  const back = page.getByRole("button", { name: "Back", exact: true });
  await startNew(page, "Event");
  await fillToReview(page, { title: newTitle("Back") });
  await back.click();
  await onStep(page, "Registration");
  await back.click();
  await onStep(page, "When & Where");
  await expect(field(page, "Start Time")).toHaveValue("18:00");
  await expect(field(page, "End Time")).toHaveValue("20:00");
  await expect(textbox(page, "Location")).toHaveValue("Parish hall");
});

test("a saved draft is finished and published later", async ({ openAs }) => {
  const title = newTitle("Later");
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await fillToReview(team, { title });
  await team.getByRole("button", { name: "Save Draft" }).click();
  await expect(shownText(team, "Draft saved")).toBeVisible();

  await openInManage(team, title);
  await expect(shownText(team, "This event is a draft.")).toBeVisible();
  const event = team.url();
  await editEvent(team, event);
  await expect(textbox(team, "Title")).toHaveValue(title);
  await goToStep(team, "When & Where");
  await expect(field(team, "Start Time")).toHaveValue("18:00");
  await expect(textbox(team, "Location")).toHaveValue("Parish hall");
  await goToStep(team, "Review");
  expect(await publish(team, title)).toBe(event);

  await openEvent(await openAs("guest"), title);
});

test("a draft waits for its author, and no one else sees it", async ({
  openAs,
}) => {
  const title = newTitle("Draft");
  const team = await openAs("churchTeam");
  await startNew(team, "Event");
  await textbox(team, "Title").fill(title);
  // A draft has to belong to a Church. The rest can wait.
  await choose(team, "Church", /^St\. Mary/);
  // It saves itself: nothing here is tapped to save it.
  await expect(shownText(team, "Progress saved")).toBeVisible();

  await openInManage(team, title);
  await expect(shownText(team, "This event is a draft.")).toBeVisible();
  const draft = team.url();
  await editEvent(team, draft);
  await expect(textbox(team, "Title")).toHaveValue(title);

  const guest = await openAs("guest");
  await guest.goto(`/?q=${encodeURIComponent(title)}`);
  await expect(shownText(guest, "No results found")).toBeVisible();
  // What the server sends, not what the page shows: a missing page found while
  // streaming makes React report an error, though people see the right screen.
  const sentTo = async (page: Page) => (await page.request.get(draft)).text();
  expect(await sentTo(team)).toContain(title);
  expect(await sentTo(guest)).not.toContain(title);
});

test("a draft moves to another Church and Category", async ({ openAs }) => {
  const title = newTitle("Moved");
  // Someone who may create Events in both Churches.
  const admin = await openAs("platformAdmin");
  await startNew(admin, "Event");
  await fillToReview(admin, { title });
  await admin.getByRole("button", { name: "Save Draft" }).click();
  await expect(shownText(admin, "Draft saved")).toBeVisible();

  await openInManage(admin, title);
  const event = admin.url();
  await editEvent(admin, event);
  await choose(admin, "Church", /^St\. George/);
  await choose(admin, "Category", /^Youth Meeting$/);
  await goToStep(admin, "Review");
  await publish(admin, title);
  await expect(admin.getByRole("link", { name: /^St\. George/ })).toBeVisible();
  await expect(shownText(admin, "Youth Meeting")).toBeVisible();
  await expect(admin.getByRole("link", { name: /^St\. Mary/ })).toHaveCount(0);
});

test("a Camp always takes registrations, and shows its schedule", async ({
  openAs,
}) => {
  const title = newTitle("Camp");
  const page = await openAs("churchTeam");
  await startNew(page, "Event");
  await fillToReview(page, {
    title,
    category: "Camp",
    starts: { inDays: 30, at: "09:00" },
    ends: { inDays: 32, at: "15:00" },
    agenda: ["Opening prayer", "Kayaking"],
  });
  const back = page.getByRole("button", { name: "Back", exact: true });
  for (const step of ["Camp Details", "Questions", "Registration"] as const) {
    await back.click();
    await onStep(page, step);
  }
  await expect(registrationSwitch(page)).toBeChecked();
  await expect(registrationSwitch(page)).toBeDisabled();
  await goToStep(page, "Review");
  await publish(page, title);
  await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
  await expect(shownText(page, "Opening prayer")).toBeVisible();
  await expect(shownText(page, "Kayaking")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Register", exact: true })
  ).toBeVisible();
});

test("an Organiser's Admin creates an Event under it", async ({ openAs }) => {
  const organiser = "St. Mary Sunday School";
  const title = newTitle("Lesson");
  const page = await openAs("organiserAdmin");
  await page.goto("/churches");
  await page
    .getByRole("link", { name: /^St\. Mary/ })
    .first()
    .click();
  await page.getByRole("tab", { name: "Organisers" }).click();
  await page.getByRole("link", { name: organiser }).click();
  await page.getByRole("heading", { level: 1, name: organiser }).waitFor();
  await page.getByRole("link", { name: "Create Event" }).click();
  await page.getByRole("heading", { level: 1, name: "Create Event" }).waitFor();
  await publishEvent(page, { title, fixedHost: true });

  await page.getByRole("link", { name: organiser }).click();
  await page.getByRole("heading", { level: 1, name: organiser }).waitFor();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
});
