import {
  CATEGORIES,
  CATEGORY_IDS,
  categoryIdsMatching,
  categoryLabel,
  getCategory,
  isCategoryId,
} from "@/domains/events/categories";

describe("Category registry", () => {
  it("gives every Category a unique, stable-looking id", () => {
    expect(new Set(CATEGORY_IDS).size).toBe(CATEGORIES.length);
    for (const id of CATEGORY_IDS) expect(id).toMatch(/^[A-Z][A-Z0-9_]*$/);
  });

  it("gives every Category a unique label", () => {
    const labels = CATEGORIES.map((c) => c.label.toLowerCase());
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("looks a Category up by id", () => {
    expect(getCategory("CAMP")?.label).toBe("Camp");
    expect(getCategory("Camp")).toBeUndefined();
    expect(getCategory("")).toBeUndefined();
    expect(getCategory(null)).toBeUndefined();
  });

  it("tells known ids apart", () => {
    expect(isCategoryId("BIBLE_STUDY")).toBe(true);
    expect(isCategoryId("Bible Study")).toBe(false);
    expect(isCategoryId(undefined)).toBe(false);
  });

  it("labels an unknown id as a plain Event, reporting it once", () => {
    const spy = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(categoryLabel("YOUTH_MEETING")).toBe("Youth Meeting");
    expect(categoryLabel("GONE")).toBe("Event");
    expect(categoryLabel("GONE")).toBe("Event");
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("matches search text against labels, not ids", () => {
    expect(categoryIdsMatching("camp")).toEqual(["CAMP"]);
    expect(categoryIdsMatching("MEETING")).toEqual([
      "YOUTH_MEETING",
      "SERVANTS_MEETING",
    ]);
    expect(categoryIdsMatching("bible_study")).toEqual([]);
    expect(categoryIdsMatching("  ")).toEqual([]);
  });
});
