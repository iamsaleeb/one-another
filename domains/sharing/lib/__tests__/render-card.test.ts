/** @jest-environment node */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { loadPhoto } from "../photo";
import { renderCard } from "../render-card";
import type { ShareCard } from "../card";

jest.mock("../photo", () => ({ loadPhoto: jest.fn() }));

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

beforeEach(() => {
  drawn.length = 0;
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

// Its renderer throws on Arabic, and draws boxes for other scripts.
it("leaves out a name it can't draw, and keeps the rest", async () => {
  const markup = await markupOf({ ...card, title: "مخيم Camp" });
  expect(markup).not.toContain("Camp");
  expect(markup).toContain("Youth · St. Mark");
});

it("draws accents, punctuation and emoji", async () => {
  const title = "Café — “Él” & co. 🎉";
  expect(await markupOf({ ...card, title })).toContain("Café — “Él”");
});

it("draws it without words when drawing fails", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("unsupported");
  draw.mockRejectedValueOnce(failure);
  const response = await renderCard({ ...card, cancelled: true });
  expect(response.status).toBe(200);
  expect(drawn).toHaveLength(2);
  expect(drawn[1]).not.toContain("Youth Camp");
  expect(drawn[1]).toContain("Cancelled");
  expect(error).toHaveBeenCalledWith(
    "Failed to draw a link preview image:",
    failure
  );
});
