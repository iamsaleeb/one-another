// Signs each account in once, through the UI, and saves its session.
import { test as setup } from "@playwright/test";
import { ACCOUNTS, sessionFile, type Account } from "./accounts";
import { signIn } from "./steps";

for (const account of Object.keys(ACCOUNTS) as Account[]) {
  setup(`sign in as ${account}`, async ({ page, context }) => {
    await page.goto("/login");
    await signIn(page, ACCOUNTS[account]);
    await page.waitForURL("/");
    await context.storageState({ path: sessionFile(account) });
  });
}
