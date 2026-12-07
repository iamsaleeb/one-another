import {
  CATEGORIES,
  CATEGORY_IDS,
  categoryChoiceError,
  categoryIdsMatching,
  categoryLabel,
  getCategory,
  isAlwaysOpen,
  isCategoryId,
  openCategories,
  type CategoryDefinition,
} from "@/domains/events/categories";
import {
  isMonthDay,
  monthDayIn,
  type MonthDay,
} from "@/domains/events/categories/season";
import { camp } from "@/domains/events/categories/camp/definition";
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
  const day = (iso: string, zone?: string) => monthDayIn(new Date(iso), zone);
  const today = day("2026-12-07T12:00:00Z");
  const openIds = (on: MonthDay) => openCategories(on).map((c) => c.id);

  it("opens Christmas Carols only from 1 to 26 December", () => {
    const open = (iso: string, zone?: string) =>
      openIds(day(iso, zone)).includes("CHRISTMAS_CAROLS");
    expect(open("2026-11-30T12:00:00Z")).toBe(false);
    expect(open("2026-12-01T00:00:00Z")).toBe(true);
    expect(open("2026-12-26T12:00:00Z")).toBe(true);
    expect(open("2026-12-27T12:00:00Z")).toBe(false);
    // Already 1 Dec in Sydney.
    expect(open("2026-11-30T14:00:00Z", "Australia/Sydney")).toBe(true);
  });

  it("keeps every other Category open all year", () => {
    expect(openIds("07-01")).toEqual(
      CATEGORY_IDS.filter((id) => id !== "CHRISTMAS_CAROLS")
    );
    expect(CATEGORIES.filter((c) => !isAlwaysOpen(c)).map((c) => c.id)).toEqual(
      ["CHRISTMAS_CAROLS"]
    );
  });

  it("closes a Category out of its Season", () => {
    alterCategory("CAMP", { season: { from: "12-08", to: "12-20" } });
    expect(openIds(today)).not.toContain("CAMP");
    expect(openIds("12-08")).toContain("CAMP");
    expect(isAlwaysOpen(camp)).toBe(false);
  });

  it("closes a retired Category for good", () => {
    alterCategory("BIBLE_STUDY", { retired: true });
    expect(openIds(today)).not.toContain("BIBLE_STUDY");
  });
});

describe("choosing a Category", () => {
  afterEach(restoreCategories);
  const closed = (message: string) => ({
    fieldErrors: { category: [message] },
  });
  const today = monthDayIn(new Date("2026-12-07T12:00:00Z"));

  it("needs an open one when an Event or Series is created in it", () => {
    alterCategory("CAMP", { season: { from: "12-08", to: "12-20" } });
    expect(categoryChoiceError({ category: "CAMP" }, today)).toEqual(
      closed("Camp can only be chosen 8 Dec – 20 Dec")
    );
    expect(categoryChoiceError({ category: "CAMP" }, "12-08")).toBeNull();
  });

  it("needs an open one when changed to it, or on first publishing", () => {
    alterCategory("BIBLE_STUDY", { retired: true });
    const refused = closed("Bible Study is no longer offered");
    const choose = (previous: string, publishing?: boolean) =>
      categoryChoiceError(
        { category: "BIBLE_STUDY", previous, publishing },
        today
      );
    expect(choose("CAMP")).toEqual(refused);
    expect(choose("BIBLE_STUDY", true)).toEqual(refused);
    // Keeping a closed Category is always allowed.
    expect(choose("BIBLE_STUDY")).toBeNull();
  });

  it("says nothing of an open, unknown or missing Category", () => {
    expect(categoryChoiceError({ category: "CAMP" }, today)).toBeNull();
    expect(categoryChoiceError({ category: "GONE" }, today)).toBeNull();
    expect(categoryChoiceError({ category: undefined }, today)).toBeNull();
  });

  it("judges a Season on the day it is given", () => {
    const carols = (on: MonthDay) =>
      categoryChoiceError({ category: "CHRISTMAS_CAROLS" }, on);
    expect(carols("12-10")).toBeNull();
    expect(carols("11-30")).toEqual(
      closed("Christmas Carols can only be chosen 1 Dec – 26 Dec")
    );
  });
});

describe("Seasons", () => {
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
