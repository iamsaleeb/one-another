import {
  CATEGORIES,
  CATEGORY_IDS,
  categoryIdsMatching,
  categoryLabel,
  getCategory,
  closedCategoryError,
  camp,
  isAlwaysOpen,
  isCategoryId,
  openCategories,
  whyClosed,
  type CategoryDefinition,
} from "@/domains/events/categories";
import { isMonthDay } from "@/domains/events/categories/season";
import { alterCategory, restoreCategories } from "@/test/categories";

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

describe("which Categories are open", () => {
  afterEach(restoreCategories);
  const now = new Date("2026-12-07T12:00:00Z");

  it("opens Christmas Carols only from 1 to 26 December", () => {
    const open = (iso: string, zone?: string) =>
      openCategories(new Date(iso), zone).some(
        (c) => c.id === "CHRISTMAS_CAROLS"
      );
    expect(open("2026-11-30T12:00:00Z")).toBe(false);
    expect(open("2026-12-01T00:00:00Z")).toBe(true);
    expect(open("2026-12-26T12:00:00Z")).toBe(true);
    expect(open("2026-12-27T12:00:00Z")).toBe(false);
    // Already 1 Dec in Sydney.
    expect(open("2026-11-30T14:00:00Z", "Australia/Sydney")).toBe(true);
    expect(whyClosed("CHRISTMAS_CAROLS", new Date("2026-07-01"))).toBe(
      "Christmas Carols can only be chosen 1 Dec – 26 Dec"
    );
  });

  it("keeps every other Category open all year", () => {
    const july = new Date("2026-07-01T12:00:00Z");
    expect(openCategories(july).map((c) => c.id)).toEqual(
      CATEGORY_IDS.filter((id) => id !== "CHRISTMAS_CAROLS")
    );
    expect(CATEGORIES.filter((c) => !isAlwaysOpen(c)).map((c) => c.id)).toEqual(
      ["CHRISTMAS_CAROLS"]
    );
  });

  it("closes a Category out of its Season, on the given zone's calendar", () => {
    alterCategory("CAMP", { season: { from: "12-08", to: "12-20" } });
    expect(whyClosed("CAMP", now)).toBe(
      "Camp can only be chosen 8 Dec – 20 Dec"
    );
    // Already 8 Dec in Auckland.
    expect(whyClosed("CAMP", now, "Pacific/Auckland")).toBeNull();
    expect(openCategories(now).map((c) => c.id)).not.toContain("CAMP");
    expect(isAlwaysOpen(camp)).toBe(false);
  });

  it("closes a retired Category for good", () => {
    alterCategory("BIBLE_STUDY", { retired: true });
    expect(whyClosed("BIBLE_STUDY", now)).toBe(
      "Bible Study is no longer offered"
    );
    expect(openCategories(now).map((c) => c.id)).not.toContain("BIBLE_STUDY");
  });

  it("says nothing of an open or unknown Category", () => {
    expect(whyClosed("CAMP", now)).toBeNull();
    expect(whyClosed("GONE", now)).toBeNull();
    expect(closedCategoryError(undefined, now)).toBeNull();
  });

  it("gives a field error for a closed one", () => {
    alterCategory("CAMP", { retired: true });
    expect(closedCategoryError("CAMP", now)).toEqual({
      fieldErrors: { category: ["Camp is no longer offered"] },
    });
  });

  it("judges a Season on the day and zone it is given", () => {
    const carols = (iso: string, zone?: string) =>
      closedCategoryError("CHRISTMAS_CAROLS", new Date(iso), zone);
    expect(carols("2026-12-10T12:00:00Z")).toBeNull();
    expect(carols("2026-11-30T12:00:00Z")).toEqual({
      fieldErrors: {
        category: ["Christmas Carols can only be chosen 1 Dec – 26 Dec"],
      },
    });
    // Already 1 Dec in Sydney.
    expect(carols("2026-11-30T14:00:00Z", "Australia/Sydney")).toBeNull();
  });

  it("gives every Season real days", () => {
    for (const { id, season } of CATEGORIES as readonly CategoryDefinition[]) {
      if (!season) continue;
      expect([id, isMonthDay(season.from), isMonthDay(season.to)]).toEqual([
        id,
        true,
        true,
      ]);
    }
  });
});
