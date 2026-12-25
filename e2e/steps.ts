// Steps several journeys share.
import { expect, type Locator, type Page } from "@playwright/test";

// The code the server accepts when OTP_DEV_BYPASS is on.
const CODE = "000000";

// From the sign-in form, which the caller has opened. Returns once the code is
// typed; the form submits itself.
export async function signIn(page: Page, email: string): Promise<void> {
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  // The only textbox on this step.
  await page.getByRole("textbox").fill(CODE);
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

export async function openEvent(page: Page, title: string): Promise<void> {
  await page.goto(`/?q=${encodeURIComponent(title)}`);
  await page.getByRole("link", { name: title }).click();
  await page.getByRole("heading", { level: 1, name: title }).waitFor();
}
