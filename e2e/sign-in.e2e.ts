import { expect, test } from "./fixtures";
import { CODE, signIn, signUp } from "./steps";

// The server checks one code per address every 10 seconds, so a retry signs in
// as someone else. Seeded, onboarded people no other test signs in as.
const DOUBLE_TAP = ["user@example.com", "youthleader@example.com"];
const SIGN_IN_AGAIN = [
  ["churchadmin1@example.com", "churchadmin2@example.com"],
  ["seriesmanager@example.com", "serieseditor@example.com"],
];

// Taps Verify the moment it can be tapped again after going busy. A successful
// sign-in should leave no such moment, but a broken one leaves it for only a
// few milliseconds here (far longer on a slow phone), too short for a
// locator's click to hit reliably. So the page does the tapping itself.
function tapVerifyWhenItComesBack() {
  const seen = { busy: false };
  let tapped = false;
  new MutationObserver(() => {
    const verify = [...document.querySelectorAll("button")].find(
      // Only what a person could tap: Next keeps left pages hidden.
      (b) => /^Verify/.test(b.textContent ?? "") && b.checkVisibility()
    );
    if (!verify) return;
    if (verify.disabled) seen.busy = true;
    else if (seen.busy && !tapped) {
      tapped = true;
      verify.click();
    }
  }).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
  });
  return seen;
}

test("tapping Verify after the code submits itself signs in once", async ({
  openAs,
}, testInfo) => {
  const page = await openAs("guest");
  await page.goto("/login");
  const actions: string[] = [];
  page.on("request", (r) => {
    // Server actions, wherever the page is by the time one is sent.
    if (r.method() === "POST" && r.headers()["next-action"])
      actions.push(r.url());
  });
  const seen = await page.evaluateHandle(tapVerifyWhenItComesBack);
  await signIn(page, DOUBLE_TAP[testInfo.retry]);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  // Otherwise the button was never watched.
  expect(await seen.evaluate((s) => s.busy), "Verify went busy").toBe(true);
  expect(actions).toHaveLength(2); // asking for the code, then checking it
});

test("a new person signs in and completes onboarding", async ({ openAs }) => {
  const page = await openAs("guest");
  await signUp(page, `newcomer-${Date.now()}@example.com`, "Nora Newcomer");
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Nora Newcomer" })
  ).toBeVisible();
});

test("a deleted account is gone", async ({ openAs }) => {
  const email = `leaver-${Date.now()}@example.com`;
  const page = await openAs("guest");
  await signUp(page, email, "Leo Leaver");
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("link", { name: "Delete Account" }).click();
  await page
    .getByRole("textbox", { name: /to confirm/ })
    .fill("delete my account");
  await page.getByRole("button", { name: "Delete My Account" }).click();
  await expect(page).toHaveURL("/login");

  // Signing in again starts from nothing: the app has never met them.
  const again = await openAs("guest");
  await again.goto("/login");
  await signIn(again, email);
  // Refused until 10 seconds after this address's last code, so keep trying.
  await expect(async () => {
    if (new URL(again.url()).pathname === "/login")
      await again.getByRole("textbox").fill(CODE, { timeout: 1000 });
    await expect(again).toHaveURL(/\/onboarding/, { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
});

test("someone who signs out can sign in again", async ({
  openAs,
}, testInfo) => {
  const [first, second] = SIGN_IN_AGAIN[testInfo.retry];
  const page = await openAs("guest");
  await page.goto("/login");
  // A reload would give a new form, and prove nothing about the old one.
  let reloads = 0;
  page.on("load", () => reloads++);
  await signIn(page, first);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  // Next may bring the sign-in page back as it was left, on the code step.
  const startAgain = page.getByRole("button", {
    name: "Use a different email",
  });
  await expect(
    page.getByRole("textbox", { name: "Email" }).or(startAgain)
  ).toBeVisible();
  if (await startAgain.isVisible()) await startAgain.click();
  await signIn(page, second);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  expect(reloads, "the page was never reloaded").toBe(0);
});
