import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { openEvent, shownText } from "./steps";

// Opens the first Event on Home, and returns its address.
async function openAnEvent(page: Page): Promise<string> {
  await page.goto("/");
  await page
    .getByRole("main")
    .locator('a[href^="/events/"]:not([href$="/create"])')
    .first()
    .click();
  await expect(page).toHaveURL(/\/events\/[^/]+$/);
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  return page.url();
}

// Headless browsers have no share sheet, and WebKit no clipboard to read, so
// each is stood in for, and keeps what it was given.
async function standIn(page: Page, { canShare }: { canShare: boolean }) {
  await page.addInitScript((share) => {
    const given: unknown[] = [];
    Object.assign(window, { given });
    const keep = (value: unknown) => {
      given.push(value);
      return Promise.resolve();
    };
    Object.defineProperty(navigator, "share", {
      value: share ? keep : undefined,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: keep },
    });
  }, canShare);
}

const given = (page: Page) =>
  page.evaluate(() => (window as unknown as { given: unknown[] }).given);

test("a guest shares an Event", async ({ openAs }) => {
  const guest = await openAs("guest");
  await standIn(guest, { canShare: true });
  const url = await openAnEvent(guest);
  await guest.getByRole("button", { name: "Share" }).click();
  await expect
    .poll(() => given(guest))
    .toEqual([
      {
        title: await guest.getByRole("heading", { level: 1 }).innerText(),
        url,
      },
    ]);
});

test("a guest copies an Event's link where there is no share sheet", async ({
  openAs,
}) => {
  const guest = await openAs("guest");
  await standIn(guest, { canShare: false });
  const url = await openAnEvent(guest);
  await guest.getByRole("button", { name: "Share" }).click();
  await expect(shownText(guest, "Link copied")).toBeVisible();
  expect(await given(guest)).toEqual([url]);
});

// Those who run an Event have the most buttons, here beside a long badge.
test("the buttons of an Event stay inside its card on a small phone", async ({
  openAs,
}) => {
  const admin = await openAs("churchAdmin");
  await admin.setViewportSize({ width: 360, height: 740 });
  await openEvent(admin, "New Servants Orientation Evening");
  const card = admin.locator('[data-slot="card"]').first();
  await expect(card.getByRole("button", { name: "Share" })).toBeVisible();
  const cardBox = await card.boundingBox();
  const last = await card
    .getByRole("button", { name: "More options" })
    .boundingBox();
  expect(last!.x + last!.width).toBeLessThanOrEqual(
    cardBox!.x + cardBox!.width
  );
});
