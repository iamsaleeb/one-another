import {
  isInSeason,
  isMonthDay,
  monthDayIn,
  seasonLabel,
  type Season,
} from "@/domains/events/categories/season";

const at = (iso: string) => new Date(iso);
const inSeason = (season: Season, now: Date, zone?: string | null) =>
  isInSeason(season, monthDayIn(now, zone));
const christmas: Season = { from: "11-01", to: "12-26" };
const newYear: Season = { from: "12-01", to: "01-06" };

describe("isInSeason", () => {
  it.each([
    ["2026-10-31T12:00:00Z", false],
    ["2026-11-01T00:00:00Z", true],
    ["2026-12-26T23:59:59Z", true],
    ["2026-12-27T00:00:00Z", false],
  ])("includes both ends: %s → %s", (iso, expected) => {
    expect(inSeason(christmas, at(iso))).toBe(expected);
  });

  it.each([
    ["2026-11-30T12:00:00Z", false],
    ["2026-12-01T12:00:00Z", true],
    ["2027-01-01T12:00:00Z", true],
    ["2027-01-06T12:00:00Z", true],
    ["2027-01-07T12:00:00Z", false],
    ["2027-06-15T12:00:00Z", false],
  ])("runs over the new year: %s → %s", (iso, expected) => {
    expect(inSeason(newYear, at(iso))).toBe(expected);
  });

  it("takes the day on the given zone's calendar", () => {
    // 31 Oct 14:00 UTC is already 1 Nov in Sydney, still 31 Oct in New York.
    const now = at("2026-10-31T14:00:00Z");
    expect(inSeason(christmas, now, "Australia/Sydney")).toBe(true);
    expect(inSeason(christmas, now, "America/New_York")).toBe(false);
    // 27 Dec 02:00 UTC is still 26 Dec in Los Angeles.
    const late = at("2026-12-27T02:00:00Z");
    expect(inSeason(christmas, late, "America/Los_Angeles")).toBe(true);
    expect(inSeason(christmas, late, "UTC")).toBe(false);
  });

  it("uses UTC for no zone or an unknown one", () => {
    const now = at("2026-10-31T14:00:00Z");
    expect(inSeason(christmas, now, null)).toBe(false);
    expect(inSeason(christmas, now, "Mars/Olympus")).toBe(false);
  });

  it("takes in a leap day only if the Season names it", () => {
    const leapDay = at("2028-02-29T12:00:00Z");
    expect(inSeason({ from: "02-01", to: "02-28" }, leapDay)).toBe(false);
    expect(inSeason({ from: "02-01", to: "02-29" }, leapDay)).toBe(true);
  });
});

describe("isMonthDay", () => {
  it.each(["01-01", "02-29", "12-31", "11-30"])("accepts %s", (v) => {
    expect(isMonthDay(v)).toBe(true);
  });

  it.each(["1-01", "13-01", "00-10", "02-30", "04-31", "12-1", "Dec-25"])(
    "rejects %s",
    (v) => {
      expect(isMonthDay(v)).toBe(false);
    }
  );
});

describe("seasonLabel", () => {
  it("names the days", () => {
    expect(seasonLabel(christmas)).toBe("1 Nov – 26 Dec");
    expect(seasonLabel(newYear)).toBe("1 Dec – 6 Jan");
  });
});
