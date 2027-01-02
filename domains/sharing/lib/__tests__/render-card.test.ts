/** @jest-environment node */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { cacheLife } from "next/cache";
import { loadPhoto } from "../photo";
import { renderCard } from "../render-card";
import type { ShareCard } from "../card";

jest.mock("../photo", () => ({ loadPhoto: jest.fn() }));
jest.mock("next/cache", () => ({ cacheLife: jest.fn() }));

// The real one can't load in Jest. e2e/sharing.e2e.ts draws for real.
const drawn: string[] = [];
const draw = jest.fn<Promise<Buffer>, []>();
jest.mock("next/og", () => ({
  ImageResponse: class {
    constructor(element: ReactElement) {
      drawn.push(renderToStaticMarkup(element));
    }
    arrayBuffer = () => draw();
  },
}));

const card: ShareCard = {
  title: "Youth Camp 2027",
  subtitle: "Youth · St. Mark",
  photoUrl: null,
  tone: "violet",
  cancelled: false,
};
const png = () =>
  sharp({
    create: { width: 1200, height: 630, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();

// Whether the emoji set has one.
const fetched = jest.spyOn(globalThis, "fetch");
afterAll(() => {
  fetched.mockRestore();
});

beforeEach(() => {
  drawn.length = 0;
  fetched.mockReset().mockResolvedValue(new Response(null, { status: 200 }));
  draw.mockReset().mockImplementation(png);
  jest.mocked(loadPhoto).mockReset().mockResolvedValue(null);
});

async function markupOf(shown: ShareCard | null): Promise<string> {
  await renderCard(shown);
  return drawn.at(-1)!;
}

it("answers with a JPEG that is kept for five minutes", async () => {
  const response = await renderCard(card);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(response.headers.get("cache-control")).toBe(
    "public, max-age=300, s-maxage=300"
  );
  const image = Buffer.from(await response.arrayBuffer());
  expect(await sharp(image).metadata()).toMatchObject({
    format: "jpeg",
    width: 1200,
    height: 630,
  });
});

it("shows the name, the host and the brand", async () => {
  const markup = await markupOf(card);
  expect(markup).toContain("Youth Camp 2027");
  expect(markup).toContain("Youth · St. Mark");
  expect(markup).toContain("1Another");
  expect(markup).not.toContain("Cancelled");
  expect(markup).not.toContain("<img");
});

it("leaves out signs it can't draw", async () => {
  fetched.mockResolvedValue(new Response(null, { status: 404 }));
  const markup = await markupOf({ ...card, title: "★ Youth Camp 🫨" });
  expect(markup).toContain(">Youth Camp<");
});

it("keeps a drawn image as long as a browser does", async () => {
  await renderCard(card);
  expect(cacheLife).toHaveBeenCalledWith(
    expect.objectContaining({ revalidate: 300 })
  );
});

it("labels a cancelled one", async () => {
  expect(await markupOf({ ...card, cancelled: true })).toContain("Cancelled");
});

it("shows the photo", async () => {
  jest.mocked(loadPhoto).mockResolvedValue(Buffer.from("photo"));
  const markup = await markupOf({ ...card, photoUrl: "address" });
  expect(loadPhoto).toHaveBeenCalledWith("address");
  expect(markup).toContain(
    `src="data:image/jpeg;base64,${Buffer.from("photo").toString("base64")}"`
  );
});

it("shows the app itself without a card", async () => {
  const markup = await markupOf(null);
  expect(markup).toContain("1Another");
  expect(markup).toContain("Connect with your church community");
});

// The renderer throws on Arabic, and draws Hebrew backwards.
it.each(["مخيم الشباب", "مخيم الشباب 2027 🎉", "מחנה"])(
  "leaves out %s, and keeps the rest",
  async (title) => {
    const markup = await markupOf({ ...card, title });
    expect(markup).not.toContain(title);
    expect(markup).not.toContain("2027");
    expect(markup).toContain("Youth · St. Mark");
  }
);

it.each([
  ["St. Mary's Church (كنيسة العذراء)", "St. Mary&#x27;s Church"],
  ["كنيسة العذراء – St. Mary", "St. Mary"],
  ["St. Mary (كنيسة العذراء) Youth", "St. Mary Youth"],
])("keeps the part of %s it can draw", async (title, drawnPart) => {
  expect(await markupOf({ ...card, title })).toContain(`>${drawnPart}<`);
});

it.each(["시드니 한인교회", "悉尼華人教會", "Αγία Μαρία", "Святая Мария"])(
  "draws %s",
  async (title) => {
    expect(await markupOf({ ...card, title })).toContain(title);
  }
);

it("draws accents, punctuation and emoji", async () => {
  const title = "Café — “Él” & co. 🎉";
  expect(await markupOf({ ...card, title })).toContain("Café — “Él”");
});

// Emoji, and letters our font lacks, are fetched from outside.
describe("when drawing fails", () => {
  const failure = new Error("unreachable");
  let error: jest.SpyInstance;
  beforeEach(() => {
    error = jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    expect(error).toHaveBeenCalledWith(
      "Failed to draw a link preview image:",
      expect.any(Error)
    );
  });

  it("tries again with only what needs no fetching", async () => {
    draw.mockRejectedValueOnce(failure);
    const markup = await markupOf({ ...card, title: "Youth Camp 🎉 교회" });
    expect(drawn).toHaveLength(2);
    expect(markup).toContain(">Youth Camp<");
  });

  it("then goes without words", async () => {
    draw.mockRejectedValueOnce(failure).mockRejectedValueOnce(failure);
    const response = await renderCard({ ...card, cancelled: true });
    expect(response.status).toBe(200);
    expect(drawn).toHaveLength(3);
    expect(drawn[2]).not.toContain("Youth");
    expect(drawn[2]).toContain("Cancelled");
  });

  it("doesn't wait for a fetch that hangs", async () => {
    jest.useFakeTimers({
      doNotFake: ["nextTick", "setImmediate", "queueMicrotask"],
    });
    try {
      draw.mockReturnValueOnce(new Promise(() => {}));
      const response = renderCard({ ...card, title: "Camp 🎉" });
      await jest.advanceTimersByTimeAsync(3000);
      expect((await response).status).toBe(200);
      expect(drawn).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
