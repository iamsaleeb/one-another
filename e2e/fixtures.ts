// A test that imports `test` from here fails if a browser logs an error, in its
// own `page` or in one from `openAs`, which gives each person in a journey a
// browser of their own.
import {
  expect,
  test as base,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { sessionFile, type Account } from "./accounts";

// Console errors and uncaught errors from every page of the context, as they
// happen.
export function watchErrors(context: BrowserContext): string[] {
  const errors: string[] = [];
  context.on("console", (message) => {
    if (message.type() === "error")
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
  if (process.env.NOVT)
    await context.addInitScript(() => {
      Reflect.deleteProperty(Document.prototype, "startViewTransition");
    });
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
  openAs: (who: Account | "guest") => Promise<Page>;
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

    await provide(async (who) => {
      // The project's settings apply to these contexts too.
      const context = await browser.newContext(
        who === "guest" ? {} : { storageState: sessionFile(who) }
      );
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
