import {
  CATEGORIES,
  CATEGORY_IDS,
  categoryChoiceError,
  categoryIdsMatching,
  categoryLabel,
  getCategory,
  isAlwaysOpen,
  isCategoryId,
  isShown,
  openCategories,
  shownCategories,
} from "@/domains/events/categories";
import { todayIn } from "@/domains/events/categories/season";
import { bibleStudy } from "@/domains/events/categories/bible-study/definition";
import { camp } from "@/domains/events/categories/camp/definition";
import { alterCategory, restoreCategories } from "@/test/categories";

// May be chosen from 8 December, 4 weeks before it starts.
const camping = { from: "2027-01-05", to: "2027-01-20" };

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
  const today = "2026-12-07";
  const openIds = (on: string) => openCategories(on).map((c) => c.id);
  const shownIds = (on: string) => shownCategories(on).map((c) => c.id);
  const include = (ids: (on: string) => string[], id: string, days: string[]) =>
    days.map((on) => ids(on).includes(id));

  it("opens Christmas Carols from 4 weeks before Kiahk until Nativity", () => {
    expect(
      include(openIds, "CHRISTMAS_CAROLS", [
        "2026-11-11",
        "2026-11-12",
        "2026-12-27",
        "2027-01-07",
        "2027-01-08",
      ])
    ).toEqual([false, true, true, true, false]);
  });

  it("shows members the Christmas Carols filter from Kiahk to Nativity", () => {
    expect(
      include(shownIds, "CHRISTMAS_CAROLS", [
        "2026-12-09",
        "2026-12-10",
        "2027-01-07",
        "2027-01-08",
      ])
    ).toEqual([false, true, true, false]);
  });

  it("opens Passion Week 4 weeks early, and shows it only that week", () => {
    const days = [
      "2027-03-26",
      "2027-03-27",
      "2027-04-23",
      "2027-04-24",
      "2027-05-02",
      "2027-05-03",
    ];
    expect(include(openIds, "PASSION_WEEK", days)).toEqual([
      false,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(include(shownIds, "PASSION_WEEK", days)).toEqual([
      false,
      false,
      false,
      true,
      true,
      false,
    ]);
  });

  it("takes the day on the given zone's calendar", () => {
    // Already 12 Nov in Sydney.
    const now = new Date("2026-11-11T14:00:00Z");
    expect(openIds(todayIn(now))).not.toContain("CHRISTMAS_CAROLS");
    expect(openIds(todayIn(now, "Australia/Sydney"))).toContain(
      "CHRISTMAS_CAROLS"
    );
  });

  it("keeps every other Category open all year", () => {
    const seasonal = ["CHRISTMAS_CAROLS", "PASSION_WEEK"];
    const allYear = CATEGORY_IDS.filter((id) => !seasonal.includes(id));
    expect(openIds("2027-07-01")).toEqual(allYear);
    expect(shownIds("2027-07-01")).toEqual(allYear);
    expect(CATEGORIES.filter((c) => !isAlwaysOpen(c)).map((c) => c.id)).toEqual(
      seasonal
    );
  });

  it("closes a Category out of its Season", () => {
    alterCategory("CAMP", { season: () => camping });
    expect(openIds(today)).not.toContain("CAMP");
    expect(openIds("2026-12-08")).toContain("CAMP");
    expect(isAlwaysOpen(camp)).toBe(false);
  });

  it("closes a retired Category for good", () => {
    alterCategory("BIBLE_STUDY", { retired: true });
    expect(openIds(today)).not.toContain("BIBLE_STUDY");
    expect(isShown(bibleStudy, today)).toBe(false);
  });
});

describe("choosing a Category", () => {
  afterEach(restoreCategories);
  const closed = (message: string) => ({
    fieldErrors: { category: [message] },
  });
  const today = "2026-12-07";

  it("needs an open one when an Event or Series is created in it", () => {
    alterCategory("CAMP", { season: () => camping });
    expect(categoryChoiceError({ category: "CAMP" }, today)).toEqual(
      closed("Camp can only be chosen 8 Dec – 20 Jan")
    );
    expect(categoryChoiceError({ category: "CAMP" }, "2026-12-08")).toBeNull();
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
    const carols = (on: string) =>
      categoryChoiceError({ category: "CHRISTMAS_CAROLS" }, on);
    expect(carols("2026-12-10")).toBeNull();
    expect(carols("2026-11-11")).toEqual(
      closed("Christmas Carols can only be chosen 12 Nov – 7 Jan")
    );
    // The next one's days, which are a day later.
    expect(carols("2027-01-08")).toEqual(
      closed("Christmas Carols can only be chosen 13 Nov – 7 Jan")
    );
  });
});
