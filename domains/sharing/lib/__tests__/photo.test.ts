/** @jest-environment node */
import sharp from "sharp";
import { loadPhoto } from "../photo";

const URL_OF_OURS =
  "https://store1.public.blob.vercel-storage.com/cover/u1/a.jpg";
const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();
let error: jest.SpyInstance;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  error = jest.spyOn(console, "error").mockImplementation(() => {});
});

const picture = () =>
  sharp({
    create: { width: 300, height: 500, channels: 3, background: "#336699" },
  });
const answer = (body: Uint8Array | ReadableStream, init?: ResponseInit) =>
  fetchMock.mockResolvedValue(new Response(body as BodyInit, init));

it.each(["png", "webp", "avif"] as const)(
  "turns a %s into a JPEG that fills the preview",
  async (format) => {
    answer(new Uint8Array(await picture().toFormat(format).toBuffer()));
    const photo = await loadPhoto(URL_OF_OURS);
    expect(await sharp(photo!).metadata()).toMatchObject({
      format: "jpeg",
      width: 1200,
      height: 630,
    });
    expect(error).not.toHaveBeenCalled();
  }
);

it("gives up on a slow or redirected photo", async () => {
  answer(new Uint8Array(await picture().png().toBuffer()));
  await loadPhoto(URL_OF_OURS);
  expect(fetchMock).toHaveBeenCalledWith(URL_OF_OURS, {
    redirect: "error",
    signal: expect.any(AbortSignal),
  });
});

it.each([null, "https://evil.test/a.jpg", "http://169.254.169.254/latest"])(
  "never asks for %p",
  async (url) => {
    await expect(loadPhoto(url)).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  }
);

describe("has no photo, and says so in the logs, for", () => {
  afterEach(() => {
    expect(error).toHaveBeenCalledWith(
      "Failed to load a photo for a link preview:",
      expect.anything()
    );
  });

  it("a missing one", async () => {
    answer(new Uint8Array(), { status: 404 });
    await expect(loadPhoto(URL_OF_OURS)).resolves.toBeNull();
  });

  it("a request that fails or times out", async () => {
    fetchMock.mockRejectedValue(new DOMException("slow", "TimeoutError"));
    await expect(loadPhoto(URL_OF_OURS)).resolves.toBeNull();
  });

  it("something that isn't an image", async () => {
    answer(new TextEncoder().encode("<html>no</html>"));
    await expect(loadPhoto(URL_OF_OURS)).resolves.toBeNull();
  });

  it("one that says it is too big", async () => {
    answer(new Uint8Array(1), {
      headers: { "content-length": String(6 * 1024 * 1024) },
    });
    await expect(loadPhoto(URL_OF_OURS)).resolves.toBeNull();
  });

  it("one that is too big without saying so", async () => {
    let sent = 0;
    answer(
      new ReadableStream({
        pull(controller) {
          sent++;
          // Endless: only stopping early ends this.
          controller.enqueue(new Uint8Array(1024 * 1024));
        },
      })
    );
    await expect(loadPhoto(URL_OF_OURS)).resolves.toBeNull();
    expect(sent).toBeLessThan(10);
  });
});
