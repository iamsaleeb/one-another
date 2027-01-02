import { isBlobUrl, uploadOwner, uploadUrlOwner } from "../paths";

const blob = (path: string) =>
  `https://store1.public.blob.vercel-storage.com/${path}`;

describe("isBlobUrl", () => {
  it("knows a file in our store", () => {
    expect(isBlobUrl(blob("cover/u/a.jpg"))).toBe(true);
  });

  it.each([
    "http://store1.public.blob.vercel-storage.com/cover/u/a.jpg",
    "https://example.com/cover/u/a.jpg",
    "https://x.public.blob.vercel-storage.com.evil.com/a.jpg",
    "not a url",
  ])("refuses %s", (url) => {
    expect(isBlobUrl(url)).toBe(false);
  });
});

describe("uploadUrlOwner", () => {
  it("reads the uploader from one of our blob URLs", () => {
    expect(uploadUrlOwner(blob("response/u1/a.pdf"))).toBe("u1");
    expect(uploadUrlOwner(blob("response/u1/a.pdf"), "response")).toBe("u1");
  });

  it("attributes an encoded climb to the folder it really reaches", () => {
    expect(uploadUrlOwner(blob("response/u1/%2e%2e/u2/a.pdf"))).toBe("u2");
  });

  it("refuses another variant when one is asked for", () => {
    expect(uploadUrlOwner(blob("profile/u1/a.png"), "response")).toBeNull();
  });

  it.each([
    ["another host", "https://evil.example.com/response/u1/a.pdf"],
    [
      "a lookalike host",
      "https://x.public.blob.vercel-storage.com.evil.io/response/u1/a",
    ],
    [
      "plain http",
      "http://store1.public.blob.vercel-storage.com/response/u1/a",
    ],
    ["bad encoding", blob("response/u1/%E0%A4%A.pdf")],
    ["not a URL", "nope"],
  ])("returns null for %s", (_, url) => {
    expect(uploadUrlOwner(url)).toBeNull();
  });
});

describe("uploadOwner", () => {
  it("refuses dot segments", () => {
    expect(uploadOwner("response/u1/../u2/a.pdf")).toBeNull();
    expect(uploadOwner("response/u1/./a.pdf")).toBeNull();
  });
});
