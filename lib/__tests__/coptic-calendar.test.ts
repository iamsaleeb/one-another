import {
  addDays,
  christmas,
  dayIn,
  daysBetween,
  easter,
  isInRange,
  nextDay,
  formatDay,
  passionWeek,
  rangeLabel,
  weekdayOf,
} from "@/lib/coptic-calendar";

describe("easter", () => {
  it.each([
    [2026, "2026-04-12"],
    [2027, "2027-05-02"],
    [2028, "2028-04-16"],
    [2029, "2029-04-08"],
  ])("falls in %s on %s", (year, day) => {
    expect(easter(year)).toBe(day);
  });
});

describe("dayIn", () => {
  // From copticchurch.net/calendar/feasts/2027.
  it.each([
    ["JONAHS_FAST", "2027-02-22"],
    ["GREAT_LENT", "2027-03-08"],
    ["LAST_FRIDAY_OF_LENT", "2027-04-23"],
    ["LAZARUS_SATURDAY", "2027-04-24"],
    ["PALM_SUNDAY", "2027-04-25"],
    ["COVENANT_THURSDAY", "2027-04-29"],
    ["GOOD_FRIDAY", "2027-04-30"],
    ["EASTER", "2027-05-02"],
    ["THOMAS_SUNDAY", "2027-05-09"],
    ["ASCENSION", "2027-06-10"],
    ["PENTECOST", "2027-06-20"],
    ["NATIVITY", "2027-01-07"],
    ["CIRCUMCISION", "2027-01-14"],
    ["EPIPHANY", "2027-01-19"],
    ["WEDDING_AT_CANA", "2027-01-21"],
    ["ENTRANCE_INTO_THE_TEMPLE", "2027-02-15"],
    ["ANNUNCIATION", "2027-04-07"],
    ["ENTRANCE_INTO_EGYPT", "2027-06-01"],
    ["APOSTLES", "2027-07-12"],
    ["TRANSFIGURATION", "2027-08-19"],
    ["ST_MARY", "2027-08-22"],
    ["NAYROUZ", "2027-09-12"],
    ["KIAHK", "2027-12-11"],
  ] as const)("puts %s in 2027 on %s", (name, day) => {
    expect(dayIn(name, 2027)).toBe(day);
  });

  it("keeps Nativity on 7 January when the Coptic year shifts", () => {
    expect(dayIn("NATIVITY", 2028)).toBe("2028-01-07");
    expect(dayIn("EPIPHANY", 2028)).toBe("2028-01-20");
  });

  it("agrees with the Coptic calendar built into the runtime", () => {
    const format = new Intl.DateTimeFormat("en-u-ca-coptic", {
      timeZone: "UTC",
      month: "numeric",
      day: "numeric",
    });
    const coptic = (day: string) => {
      const parts = format.formatToParts(new Date(`${day}T00:00:00Z`));
      const get = (type: string) =>
        parts.find((part) => part.type === type)?.value;
      return `${get("month")}/${get("day")}`;
    };
    const fixed = {
      NAYROUZ: "1/1",
      KIAHK: "4/1",
      CIRCUMCISION: "5/6",
      EPIPHANY: "5/11",
      WEDDING_AT_CANA: "5/13",
      ENTRANCE_INTO_THE_TEMPLE: "6/8",
      ANNUNCIATION: "7/29",
      ENTRANCE_INTO_EGYPT: "9/24",
      APOSTLES: "11/5",
      TRANSFIGURATION: "12/13",
      ST_MARY: "12/16",
    } as const;
    for (let year = 2024; year <= 2040; year++)
      for (const [name, date] of Object.entries(fixed)) {
        const day = dayIn(name as keyof typeof fixed, year);
        expect([name, day.slice(0, 4), coptic(day)]).toEqual([
          name,
          String(year),
          date,
        ]);
      }
  });
});

describe("nextDay", () => {
  it("counts today", () => {
    expect(nextDay("GOOD_FRIDAY", "2027-04-30")).toBe("2027-04-30");
    expect(nextDay("GOOD_FRIDAY", "2027-05-01")).toBe("2028-04-14");
  });
});

describe("periods", () => {
  it("runs Christmas from Kiahk to Nativity, over the new year", () => {
    const range = { from: "2026-12-10", to: "2027-01-07" };
    expect(christmas("2026-11-01")).toEqual(range);
    expect(christmas("2026-12-26")).toEqual(range);
    expect(christmas("2027-01-07")).toEqual(range);
    expect(christmas("2027-01-08")).toEqual({
      from: "2027-12-11",
      to: "2028-01-07",
    });
  });

  it("runs Passion Week from Lazarus Saturday to Easter Sunday", () => {
    const range = { from: "2027-04-24", to: "2027-05-02" };
    expect(passionWeek("2026-12-26")).toEqual(range);
    expect(passionWeek("2027-04-28")).toEqual(range);
    expect(passionWeek("2027-05-02")).toEqual(range);
    expect(passionWeek("2027-05-03")).toEqual({
      from: "2028-04-08",
      to: "2028-04-16",
    });
  });
});

describe("labels", () => {
  it("writes a day and a range short", () => {
    expect(formatDay("2027-01-02")).toBe("Sat 2 Jan");
    // "Sep" and "Jun" whatever the device: some locales write "Sept", "June".
    expect(formatDay("2027-09-12")).toBe("Sun 12 Sep");
    expect(rangeLabel({ from: "2026-12-10", to: "2027-01-07" })).toBe(
      "10 Dec – 7 Jan"
    );
  });
});

describe("day arithmetic", () => {
  it("adds days over a year's end and a leap day", () => {
    expect(addDays("2027-12-31", 1)).toBe("2028-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });

  it("names the weekday", () => {
    expect(weekdayOf("2027-04-30")).toBe("FRIDAY");
    expect(weekdayOf("2027-05-02")).toBe("SUNDAY");
  });

  it("includes both ends of a range", () => {
    expect(daysBetween("2027-04-30", "2027-05-02")).toEqual([
      "2027-04-30",
      "2027-05-01",
      "2027-05-02",
    ]);
    const range = { from: "2027-04-30", to: "2027-05-02" };
    expect(
      ["2027-04-29", "2027-04-30", "2027-05-02", "2027-05-03"].map((day) =>
        isInRange(range, day)
      )
    ).toEqual([false, true, true, false]);
  });
});
