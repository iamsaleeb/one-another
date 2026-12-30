// A test that imports `test` from here fails if a browser logs an error, in its
// own `page` or in one from `openAs`, which gives each person in a journey a
// browser of their own.
import {
  expect,
  test as base,
  type BrowserContext,
  type BrowserContextOptions,
  type ConsoleMessage,
  type Page,
} from "@playwright/test";
import { sessionFile, type Account } from "./accounts";

// Auth.js asks for the session on every page, and logs an error when the page is
// left before the answer. Only WebKit still passes that on. "Load failed" is a
// request that got no answer: one the server refused reads differently.
const LEFT_EARLY =
  "Load failed. Read more at https://errors.authjs.dev#autherror";

// Someone who hasn't finished onboarding is sent back to it from everywhere, and
// so are the links Next preloads. It expects a part of the page it asked for,
// drops the 404 it gets, and loads that page when it is opened.
const PRELOAD_SENT_TO_ONBOARDING = /\/onboarding\?callbackUrl=[^&]*&_rsc=/;

function isExpected(message: ConsoleMessage): boolean {
  return (
    message.text().endsWith(LEFT_EARLY) ||
    (message.text().startsWith("Failed to load resource") &&
      PRELOAD_SENT_TO_ONBOARDING.test(message.location().url))
  );
}

// Console errors and uncaught errors from every page of the context, as they
// happen.
export function watchErrors(context: BrowserContext): string[] {
  const errors: string[] = [];
  context.on("console", (message) => {
    if (message.type() === "error" && !isExpected(message))
      errors.push(`${message.page()?.url()}: ${message.text()}`);
  });
  context.on("weberror", (webError) => {
    const error = webError.error();
    errors.push(`${webError.page()?.url()}: ${error.stack ?? error.message}`);
  });
  return errors;
}

// Vercel serves its analytics scripts itself. `next start` has none, so every
// page would log that they failed to load.
export async function stubVercelScripts(context: BrowserContext) {
  await context.route("**/_vercel/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "",
    })
  );
}

function expectNoErrors(errors: string[]) {
  expect(errors, "errors in the browser").toEqual([]);
}

interface Fixtures {
  openAs: (
    who: Account | "guest",
    options?: Pick<BrowserContextOptions, "timezoneId">
  ) => Promise<Page>;
}

export const test = base.extend<Fixtures>({
  // The built-in one, which `page` belongs to.
  context: async ({ context }, provide) => {
    const errors = watchErrors(context);
    await stubVercelScripts(context);
    await provide(context);
    expectNoErrors(errors);
  },

  openAs: async ({ browser }, provide) => {
    const contexts: BrowserContext[] = [];
    const watched: string[][] = [];

    await provide(async (who, options) => {
      // The project's settings apply to these contexts too.
      const context = await browser.newContext({
        ...options,
        ...(who === "guest" ? {} : { storageState: sessionFile(who) }),
      });
      contexts.push(context);
      watched.push(watchErrors(context));
      await stubVercelScripts(context);
      return context.newPage();
    });

    try {
      await Promise.all(contexts.map((context) => context.close()));
    } finally {
      // Also when closing fails, so what was logged isn't lost.
      expectNoErrors(watched.flat());
    }
  },
});

export { expect } from "@playwright/test";
