import type { Route } from "@playwright/test";
import { expect, test } from "./fixtures";
import { CODE, signIn, signUp } from "./steps";

// The server checks one code per address every 10 seconds, so a retry signs in
// as someone else. Seeded, onboarded people no other test signs in as (though
// auth.setup.ts does as two of them, long before any retry).
const DOUBLE_TAP = ["user@example.com", "youthleader@example.com"];
const SIGN_IN_AGAIN = [
  ["churchadmin1@example.com", "churchadmin2@example.com"],
  ["seriesmanager@example.com", "serieseditor@example.com"],
] as const;
const PRELOAD = ["eventeditor@example.com", "eventstaff@example.com"];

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
      (b) => b.textContent?.startsWith("Verify") && b.checkVisibility()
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
  await signIn(page, DOUBLE_TAP[testInfo.retry]!);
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
  const [first, second] = SIGN_IN_AGAIN[testInfo.retry]!;
  const page = await openAs("guest");
  await page.goto("/login");
  // A reload would give a new form, and prove nothing about the old one.
  let reloads = 0;
  page.on("load", () => reloads++);
  await signIn(page, first);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Profile" }).click();
  const signOut = page.waitForResponse((r) => r.request().method() === "POST");
  await page.getByRole("button", { name: "Sign out" }).click();
  // Only cleared: were it renewed too, the order would decide which one counts.
  const cookies = await (await signOut).headerValues("set-cookie");
  expect(cookies.filter((c) => c.includes("session-token="))).toEqual([
    expect.stringContaining("session-token=;"),
  ]);
  await expect(page).toHaveURL("/login");
  // Nothing of the last person is left on a phone someone else may use.
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue("");
  await signIn(page, second);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  expect(reloads, "the page was never reloaded").toBe(0);
});

// Next preloads the pages a screen links to, and one can still be on its way
// when its reader signs out.
test("a preload that finishes after signing out doesn't sign back in", async ({
  openAs,
}, testInfo) => {
  const page = await openAs("guest");
  const context = page.context();
  await page.goto("/login");
  await signIn(page, PRELOAD[testInfo.retry]!);
  await expect(page).toHaveURL("/");

  const preloads: Route[] = [];
  await context.route("**/*", async (route) => {
    if (route.request().headers()["next-router-prefetch"]) preloads.push(route);
    else await route.fallback();
  });
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await expect.poll(() => preloads.length).toBeGreaterThan(0);
  // What the browser sent with them: it was still signed in.
  const cookie = (await context.cookies())
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  // The browser keeps any cookie these answers set.
  await Promise.all(
    preloads.map(async (route) => {
      const headers = { ...route.request().headers(), cookie };
      const response = await route.fetch({ headers, maxRedirects: 0 });
      await route.fulfill({ response });
    })
  );

  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login/);
});

test("opening a page keeps someone signed in for longer", async ({
  openAs,
}) => {
  const page = await openAs("member");
  const response = await page.goto("/profile");
  expect(await response?.headerValue("set-cookie")).toContain("session-token=");
});
