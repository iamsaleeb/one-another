import {
  dateTileParts,
  formatEventRange,
  formatTimeRange,
  formatInZone,
  formatDateOnly,
  localInputsToUtcDate,
  parseDateOfBirth,
  subHours,
  getEventDays,
  formatDayLabel,
  formatDayShort,
} from "@/lib/datetime";

describe("formatEventRange", () => {
  const zone = "Australia/Sydney";
  const start = new Date("2026-12-28T08:00:00Z"); // 7 pm in Sydney

  it("says the day, and am or pm, once when both times share them", () => {
    const end = new Date("2026-12-28T11:00:00Z");
    expect(formatEventRange(start, end, zone)).toBe(
      "Mon 28 Dec, 7:00 – 10:00 pm"
    );
  });

  it("says am and pm when they differ", () => {
    const morning = new Date("2026-12-27T23:00:00Z");
    expect(formatTimeRange(morning, start, zone)).toBe("10:00 am – 7:00 pm");
  });

  it("gives both days when it ends on another one", () => {
    const end = new Date("2026-12-30T03:00:00Z");
    expect(formatEventRange(start, end, zone)).toBe(
      "Mon 28 Dec, 7:00 pm – Wed 30 Dec, 2:00 pm"
    );
  });

  it("gives the start alone without an end", () => {
    expect(formatEventRange(start, null, zone)).toBe("Mon 28 Dec, 7:00 pm");
  });

  it("reads the day in the given zone", () => {
    const lateInUtc = new Date("2026-12-28T20:00:00Z");
    expect(dateTileParts(lateInUtc, "UTC").day).toBe("28");
    expect(dateTileParts(lateInUtc, zone)).toEqual({
      weekday: "Tue",
      day: "29",
      month: "Dec",
    });
  });
});

describe("formatDateOnly", () => {
  it("formats a noon-UTC date as 'd MMMM yyyy'", () => {
    // Stored at noon UTC — safe from day-shift in any timezone
    const date = new Date("2000-03-16T12:00:00.000Z");
    const result = formatDateOnly(date);
    expect(result).toBe("16 March 2000");
  });

  it("formats a different date correctly", () => {
    const date = new Date("1990-01-01T12:00:00.000Z");
    const result = formatDateOnly(date);
    expect(result).toBe("1 January 1990");
  });
});

describe("localInputsToUtcDate", () => {
  it("returns a Date from date and time strings", () => {
    const result = localInputsToUtcDate("2025-03-16", "09:00");
    expect(result).toBeInstanceOf(Date);
    expect(isNaN(result.getTime())).toBe(false);
  });

  it("preserves the local date and time components", () => {
    const result = localInputsToUtcDate("2025-03-16", "09:30");
    // Parsed as local time — verify local components match input
    expect(result.getFullYear()).toBe(2025);
    expect(result.getMonth()).toBe(2); // March = index 2
    expect(result.getDate()).toBe(16);
    expect(result.getHours()).toBe(9);
    expect(result.getMinutes()).toBe(30);
  });
});

describe("parseDateOfBirth", () => {
  it("pins the date to noon UTC", () => {
    const result = parseDateOfBirth("2000-03-16");
    expect(result.getUTCHours()).toBe(12);
    expect(result.getUTCMinutes()).toBe(0);
    expect(result.getUTCSeconds()).toBe(0);
  });

  it("preserves the correct calendar date in UTC", () => {
    const result = parseDateOfBirth("1990-01-01");
    expect(result.getUTCFullYear()).toBe(1990);
    expect(result.getUTCMonth()).toBe(0); // January
    expect(result.getUTCDate()).toBe(1);
  });
});

describe("subHours", () => {
  it("subtracts hours from a date", () => {
    const base = new Date("2025-03-16T10:00:00.000Z");
    const result = subHours(base, 2);
    expect(result.toISOString()).toBe("2025-03-16T08:00:00.000Z");
  });

  it("crosses day boundary correctly", () => {
    const base = new Date("2025-03-16T01:00:00.000Z");
    const result = subHours(base, 2);
    expect(result.toISOString()).toBe("2025-03-15T23:00:00.000Z");
  });
});

describe("getEventDays", () => {
  it("returns every day from the start to the end inclusive", () => {
    expect(
      getEventDays(
        new Date("2026-08-07T09:00:00.000Z"),
        new Date("2026-08-09T15:00:00.000Z")
      )
    ).toEqual(["2026-08-07", "2026-08-08", "2026-08-09"]);
  });

  it("takes the days in the Event's timezone", () => {
    // Saturday 9am to Sunday 3pm in Sydney is Friday 22:00 to Sunday 04:00 UTC.
    const start = new Date("2026-08-07T23:00:00.000Z");
    const end = new Date("2026-08-09T05:00:00.000Z");
    expect(getEventDays(start, end, "Australia/Sydney")).toEqual([
      "2026-08-08",
      "2026-08-09",
    ]);
    expect(getEventDays(start, end)).toEqual([
      "2026-08-07",
      "2026-08-08",
      "2026-08-09",
    ]);
  });

  it("falls back to UTC for an unknown timezone", () => {
    expect(
      getEventDays(
        new Date("2026-08-07T23:00:00.000Z"),
        new Date("2026-08-07T23:30:00.000Z"),
        "Not/AZone"
      )
    ).toEqual(["2026-08-07"]);
  });

  it("returns a single day when the Event starts and ends on it", () => {
    expect(
      getEventDays(
        new Date("2026-08-07T09:00:00.000Z"),
        new Date("2026-08-07T11:00:00.000Z")
      )
    ).toEqual(["2026-08-07"]);
  });

  it("returns no days when the end is before the start", () => {
    expect(
      getEventDays(
        new Date("2026-08-09T09:00:00.000Z"),
        new Date("2026-08-07T09:00:00.000Z")
      )
    ).toEqual([]);
  });
});

describe("formatDayLabel", () => {
  it("returns a long-form weekday and date string", () => {
    const result = formatDayLabel("2026-08-07");
    expect(result).toMatch(/\w+, \w+ \d{1,2}/);
  });
});

describe("formatDayShort", () => {
  it("returns a short-form weekday and date string", () => {
    const result = formatDayShort("2026-08-07");
    expect(result).toMatch(/\w+, \w+ \d{1,2}/);
  });
});

describe("formatInZone", () => {
  const date = new Date("2026-03-14T08:00:00Z");

  it("formats in the zone given", () => {
    expect(formatInZone(date, "Australia/Sydney")).toBe("Sat 14 Mar, 7:00 pm");
    expect(formatInZone(date, "UTC")).toBe("Sat 14 Mar, 8:00 am");
  });

  it("falls back to Sydney without a zone it knows", () => {
    expect(formatInZone(date, null)).toBe("Sat 14 Mar, 7:00 pm");
    expect(formatInZone(date, "Not/AZone")).toBe("Sat 14 Mar, 7:00 pm");
  });
});
