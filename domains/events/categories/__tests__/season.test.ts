import {
  choosingWindow,
  isInSeason,
  rangeLabel,
  todayIn,
  type Season,
} from "@/domains/events/categories/season";

const newYear: Season = () => ({ from: "2026-12-10", to: "2027-01-07" });

describe("isInSeason", () => {
  it.each([
    ["2026-12-09", false],
    ["2026-12-10", true],
    ["2027-01-01", true],
    ["2027-01-07", true],
    ["2027-01-08", false],
  ])("includes both ends: %s → %s", (day, expected) => {
    expect(isInSeason(newYear, day)).toBe(expected);
  });
});

describe("choosingWindow", () => {
  it("starts 4 weeks before the Season and ends with it", () => {
    expect(choosingWindow(newYear, "2026-12-01")).toEqual({
      from: "2026-11-12",
      to: "2027-01-07",
    });
  });
});

describe("todayIn", () => {
  // 31 Oct 14:00 UTC is already 1 Nov in Sydney, still 31 Oct in New York.
  const now = new Date("2026-10-31T14:00:00Z");

  it("takes the day on the given zone's calendar", () => {
    expect(todayIn(now, "Australia/Sydney")).toBe("2026-11-01");
    expect(todayIn(now, "America/New_York")).toBe("2026-10-31");
  });

  it("uses UTC for no zone or an unknown one", () => {
    expect(todayIn(now, null)).toBe("2026-10-31");
    expect(todayIn(now, "Mars/Olympus")).toBe("2026-10-31");
  });
});

describe("rangeLabel", () => {
  it("names the days", () => {
    expect(rangeLabel({ from: "2026-12-10", to: "2027-01-07" })).toBe(
      "10 Dec – 7 Jan"
    );
  });
});
