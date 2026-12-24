import { CATEGORIES, categoryTone } from "@/domains/events/categories";

describe("categoryTone", () => {
  it("gives every Category an accent of its own", () => {
    const tones = CATEGORIES.map((category) => categoryTone(category.id));
    expect(tones).not.toContain(undefined);
    expect(new Set(tones).size).toBe(CATEGORIES.length);
  });

  it("leaves an unknown Category to the brand's", () => {
    expect(categoryTone("GONE")).toBeUndefined();
    expect(categoryTone(null)).toBeUndefined();
  });
});
