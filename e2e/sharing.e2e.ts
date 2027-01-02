import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { publishEvent, textbox } from "./event-form";
import {
  choose,
  newTitle,
  openChurch,
  openEvent,
  openInManage,
  shownText,
  startNew,
} from "./steps";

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

// The page's tags as a chat app reads them: as a guest, from the head alone.
async function previewOf(page: Page, path: string) {
  const html = await (
    await page.request.get(path, { headers: { "User-Agent": "WhatsApp/2.23" } })
  ).text();
  const head = html.slice(0, html.indexOf("</head>"));
  const tag = (name: string) =>
    new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(
      head
    )?.[1];
  const image = new URL(tag("og:image") ?? "missing:");
  // Not a deployment's own address, which may be behind a login.
  expect(image.origin).toBe(new URL(tag("og:url") ?? image).origin);
  return {
    title: tag("og:title"),
    description: tag("og:description"),
    card: tag("twitter:card"),
    twitterImage: tag("twitter:image"),
    // The site's own address isn't the test server's.
    image: image.pathname + image.search,
  };
}

async function imageAt(page: Page, path: string): Promise<Buffer> {
  // A redirect would be to sign in.
  const response = await page.request.get(path, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/jpeg");
  const image = await response.body();
  expect(image.length).toBeGreaterThan(5_000);
  return image;
}

test("each kind of page has a preview and an image", async ({ openAs }) => {
  const guest = await openAs("guest");
  const firstAt = async (list: string, start: string) => {
    await guest.goto(list);
    const link = guest
      .getByRole("main")
      .locator(`a[href^="${start}"]:not([href$="/create"])`)
      .first();
    return (await link.getAttribute("href"))!;
  };
  const paths = [
    await firstAt("/", "/events/"),
    await firstAt("/series", "/series/"),
    await firstAt("/churches", "/churches/"),
  ];
  // Organisers are listed on their Church's page.
  await openChurch(guest, /^St\. Mary/);
  await guest.getByRole("tab", { name: "Organisers" }).click();
  const organiser = guest.locator('a[href^="/organisers/"]').first();
  paths.push((await organiser.getAttribute("href"))!);

  const general = await imageAt(
    guest,
    (await previewOf(guest, "/login")).image
  );
  for (const path of paths) {
    const preview = await previewOf(guest, path);
    expect(preview.title, path).toBeTruthy();
    expect(preview.description, path).toBeTruthy();
    expect(preview.card).toBe("summary_large_image");
    expect(preview.twitterImage).toBeTruthy();
    expect(preview.image).toContain(`${path}/preview.jpg`);
    const image = await imageAt(guest, preview.image);
    expect(image.equals(general), path).toBe(false);
  }
});

test("a name the renderer can't draw still has an image", async ({
  openAs,
}) => {
  const title = newTitle("مخيم الشباب 🎉");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  await startNew(team, "Event");
  await publishEvent(team, { title });
  const { pathname } = new URL(team.url());
  const preview = await previewOf(guest, pathname);
  expect(preview.title).toBe(title);
  expect(preview.description).toMatch(
    /, 6:00 – 8:00 pm · Parish hall\nHosted by /
  );
  await imageAt(guest, preview.image);
});

test("a draft's link and image give nothing away", async ({ openAs }) => {
  const title = newTitle("Secret");
  const [team, guest] = await Promise.all([
    openAs("churchTeam"),
    openAs("guest"),
  ]);
  await startNew(team, "Event");
  await textbox(team, "Title").fill(title);
  await choose(team, "Church", /^St\. Mary/);
  await expect(shownText(team, "Progress saved")).toBeVisible();
  await openInManage(team, title);
  await expect(shownText(team, "This event is a draft.")).toBeVisible();
  await expect(team.getByRole("button", { name: "Share" })).toHaveCount(0);

  const draft = new URL(team.url()).pathname;
  const { image: general } = await previewOf(guest, "/login");
  const shared = await previewOf(guest, draft);
  expect(JSON.stringify(shared)).not.toContain(title);
  // The image's address, from that of a public Event.
  const event = new URL(await openAnEvent(guest)).pathname;
  const { image } = await previewOf(guest, event);
  const ofDraft = await imageAt(guest, image.replace(event, draft));
  expect(ofDraft.equals(await imageAt(guest, general))).toBe(true);
});

// Phones fetch these as a guest, and give up on a redirect. Not set up here.
for (const file of ["assetlinks.json", "apple-app-site-association"])
  test(`${file} is never behind sign-in`, async ({ openAs }) => {
    const guest = await openAs("guest");
    const response = await guest.request.get(`/.well-known/${file}`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(404);
  });
