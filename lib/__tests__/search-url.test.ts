import { searchUrl } from "@/lib/search-url";
import { searchParamsSchema } from "@/lib/validations/search";

describe("searchParamsSchema", () => {
  it("reads Following from following=1", () => {
    expect(searchParamsSchema.parse({ following: "1" }).following).toBe(true);
    expect(searchParamsSchema.parse({}).following).toBe(false);
  });

  it("keeps the rest of the search when Following is malformed", () => {
    expect(
      searchParamsSchema.parse({ q: "grace", when: "today", following: "true" })
    ).toEqual({ q: "grace", type: "all", when: "today", following: false });
    expect(
      searchParamsSchema.parse({ q: "grace", following: ["1", "1"] }).following
    ).toBe(false);
  });
});

describe("searchUrl", () => {
  const none = { type: "all" as const, following: false };

  it("is / with nothing to search for", () => {
    expect(searchUrl(none)).toBe("/");
  });

  it("carries every filter", () => {
    expect(
      searchUrl({
        q: " grace ",
        type: "events",
        category: "LITURGY",
        when: "today",
        following: true,
      })
    ).toBe("/?q=grace&type=events&category=LITURGY&when=today&following=1");
  });

  it("drops what to list when there are no words", () => {
    expect(searchUrl({ ...none, type: "churches", when: "weekend" })).toBe(
      "/?when=weekend"
    );
  });
});
