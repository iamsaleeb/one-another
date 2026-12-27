import {
  cancellableDates,
  churchNow,
  formatServiceTime,
  isOver,
  nextFeastDates,
  scheduleView,
  type ChurchServices,
  type DatedRow,
  type FeastRow,
  type PassionWeekRow,
  type WeeklyRow,
} from "../schedule";

const fields = {
  name: "DIVINE_LITURGY",
  customName: "",
  language: "",
  note: "",
  startTime: "08:00",
  endTime: null,
};
let next = 0;
const weekly = (row: Partial<WeeklyRow> = {}): WeeklyRow => ({
  id: `w${next++}`,
  ...fields,
  day: "SUNDAY",
  cancellations: [],
  ...row,
});
const dated = (date: string, row: Partial<DatedRow> = {}): DatedRow => ({
  id: `d${next++}`,
  ...fields,
  date,
  ...row,
});
const feast = (name: string, row: Partial<FeastRow> = {}): FeastRow => ({
  id: `f${next++}`,
  ...fields,
  name,
  cancellations: [],
  ...row,
});
const passion = (
  day: PassionWeekRow["day"],
  name: string,
  row: Partial<PassionWeekRow> = {}
): PassionWeekRow => ({ id: `p${next++}`, ...fields, day, name, ...row });
const saved = (services: Partial<ChurchServices>): ChurchServices => ({
  weekly: [],
  feasts: [],
  passionWeek: [],
  dated: [],
  ...services,
});
const at = (day: string, time = "12:00") => ({ day, time });

describe("formatServiceTime", () => {
  it.each([
    ["08:00", "11:00", "8:00 – 11:00 am"],
    ["19:00", "00:00", "7:00 pm – 12:00 am"],
    ["08:30", null, "8:30 am"],
    ["12:00", "13:15", "12:00 – 1:15 pm"],
  ])("%s to %s", (start, end, text) => {
    expect(formatServiceTime(start, end)).toBe(text);
  });
});

describe("isOver", () => {
  const night = { date: "2027-04-30", startTime: "23:00", endTime: "04:00" };

  it("waits for an overnight service to end the next day", () => {
    expect(isOver(night, at("2027-04-30", "23:59"))).toBe(false);
    expect(isOver(night, at("2027-05-01", "03:59"))).toBe(false);
    expect(isOver(night, at("2027-05-01", "04:00"))).toBe(true);
  });

  it("ends one with no end time with its day", () => {
    const open = { ...night, endTime: null };
    expect(isOver(open, at("2027-04-30", "23:59"))).toBe(false);
    expect(isOver(open, at("2027-05-01", "00:00"))).toBe(true);
  });
});

describe("churchNow", () => {
  it("reads the Church's own clock", () => {
    const now = new Date("2026-12-26T14:30:00Z");
    expect(churchNow(now, "Australia/Sydney")).toEqual(
      at("2026-12-27", "01:30")
    );
    expect(churchNow(now, "America/Chicago")).toEqual(
      at("2026-12-26", "08:30")
    );
    // Midnight is 00, not 24.
    expect(churchNow(new Date("2026-12-26T00:05:00Z"), "UTC").time).toBe(
      "00:05"
    );
  });
});

describe("nextFeastDates", () => {
  const next = (row: FeastRow, day: string, time?: string) =>
    nextFeastDates(row, at(day, time));

  it("moves on to next year once this year's is over", () => {
    const nativity = feast("NATIVITY", {
      startTime: "19:00",
      endTime: "00:00",
    });
    expect(next(nativity, "2026-12-26")).toEqual(["2027-01-06"]);
    expect(next(nativity, "2027-01-06", "23:59")).toEqual(["2027-01-06"]);
    expect(next(nativity, "2027-01-07", "00:00")).toEqual(["2028-01-06"]);
  });

  it("moves on the same day, when it ended earlier that day", () => {
    const row = feast("ANNUNCIATION", { endTime: "11:00" });
    expect(next(row, "2027-04-07", "10:59")).toEqual(["2027-04-07"]);
    expect(next(row, "2027-04-07", "11:00")).toEqual(["2028-04-07"]);
  });

  it("keeps one past midnight into a new year until it ends", () => {
    const eve = feast("NEW_YEARS_EVE", {
      startTime: "22:00",
      endTime: "01:00",
    });
    expect(next(eve, "2027-01-01", "00:59")).toEqual(["2026-12-31"]);
    expect(next(eve, "2027-01-01", "01:00")).toEqual(["2027-12-31"]);
  });
});

describe("coming up", () => {
  const comingUp = (dated: DatedRow[], day: string, feasts: FeastRow[] = []) =>
    scheduleView(saved({ dated, feasts }), at(day)).comingUp;

  it("shows a feast each year, with nothing saved for the year", () => {
    const nativity = [feast("NATIVITY", { startTime: "19:00" })];
    const when = (day: string) =>
      comingUp([], day, nativity).map((g) => g.when);
    expect(when("2026-12-08")).toEqual([]);
    expect(when("2026-12-09")).toEqual(["Wed 6 Jan"]);
    expect(when("2027-01-07")).toEqual([]);
    expect(when("2027-12-20")).toEqual(["Thu 6 Jan"]);
  });

  it("shows each date of one held on several, but for those cancelled", () => {
    const praises = feast("KIAHK_PRAISES", {
      cancellations: [{ date: "2027-01-02" }, { date: "2025-12-27" }],
    });
    const when = (day: string) =>
      comingUp([], day, [praises]).map((g) => g.when);
    expect(when("2026-12-13")).toEqual(["Sat 19 Dec", "Sat 26 Dec"]);
    expect(when("2027-12-26")).toEqual(["Sat 1 Jan"]);
  });

  it("shows a dated service from 28 days before until it is over", () => {
    const rows = [dated("2027-01-23")];
    expect(comingUp(rows, "2026-12-25")).toEqual([]);
    expect(comingUp(rows, "2026-12-26")).toEqual([
      expect.objectContaining({ label: "Divine Liturgy", when: "Sat 23 Jan" }),
    ]);
    expect(comingUp(rows, "2027-01-24")).toEqual([]);
  });

  it("goes by date, then time", () => {
    const rows = [
      dated("2027-01-06", { name: "VESPERS", startTime: "18:00" }),
      dated("2027-01-02", { name: "MATINS", startTime: "21:00" }),
    ];
    const feasts = [feast("NATIVITY", { startTime: "20:00" })];
    expect(comingUp(rows, "2026-12-26", feasts).map((g) => g.label)).toEqual([
      "Matins",
      "Vespers",
      "Nativity Liturgy",
    ]);
  });
});

describe("weekly services", () => {
  const days = (rows: WeeklyRow[], day = "2026-12-26") =>
    scheduleView(saved({ weekly: rows }), at(day)).weekly;

  it("orders the days from Sunday, and only those with services", () => {
    expect(
      days([weekly({ day: "SATURDAY" }), weekly({ day: "SUNDAY" })]).map(
        (d) => d.label
      )
    ).toEqual(["Sunday", "Saturday"]);
  });

  it("puts the same service under one name, by time then language", () => {
    const [sunday] = days([
      weekly({ language: "ENGLISH", note: "Kids", startTime: "09:00" }),
      weekly({ language: "ENGLISH" }),
      weekly({ language: "ARABIC" }),
      weekly({ name: "MATINS", startTime: "07:00" }),
    ]);
    expect(
      sunday!.groups.map((g) => [g.label, g.lines.map((l) => l.detail)])
    ).toEqual([
      ["Matins", [""]],
      ["Divine Liturgy", ["Arabic", "English", "Kids · English"]],
    ]);
  });

  it("keeps apart two services the admin named", () => {
    const [sunday] = days([
      weekly({ name: "OTHER", customName: "Hymns Class" }),
      weekly({ name: "OTHER", customName: "Bible Study" }),
    ]);
    expect(sunday!.groups).toHaveLength(2);
  });

  it("says which date a service is not on, 28 days ahead", () => {
    const rows = [
      weekly({
        cancellations: [{ date: "2027-01-31" }, { date: "2027-01-03" }],
      }),
    ];
    const notOn = (day: string) =>
      days(rows, day)[0]!.groups[0]!.lines[0]!.notOn;
    expect(notOn("2026-12-26")).toEqual(["Sun 3 Jan"]);
    expect(notOn("2027-01-03")).toEqual(["Sun 3 Jan", "Sun 31 Jan"]);
    expect(notOn("2027-02-01")).toEqual([]);
  });
});

describe("Passion Week", () => {
  const goodFriday = [
    passion("GOOD_FRIDAY", "APOCALYPSE_NIGHT", { startTime: "23:00" }),
    passion("GOOD_FRIDAY", "GOOD_FRIDAY_PRAYERS", { language: "ARABIC" }),
    passion("GOOD_FRIDAY", "GOOD_FRIDAY_PRAYERS", { language: "ENGLISH" }),
    passion("MONDAY", "MORNING_PASCHA"),
  ];
  const view = (
    day: string,
    passionWeek = goodFriday,
    rest: Partial<ChurchServices> = {}
  ) =>
    scheduleView(saved({ weekly: [weekly()], passionWeek, ...rest }), at(day));

  it("lists the week by day, naming its feasts", () => {
    const days = view("2027-04-01").passionWeek;
    expect(days?.map((d) => d.label)).toEqual([
      "Mon 26 Apr",
      "Good Friday · Fri 30 Apr",
    ]);
    expect(days?.[1]!.groups.map((g) => [g.label, g.lines.length])).toEqual([
      ["Good Friday Prayers", 2],
      ["Apocalypse Night", 1],
    ]);
  });

  it("comes back each year, on that year's days", () => {
    expect(view("2028-04-01").passionWeek?.map((d) => d.label)).toEqual([
      "Mon 10 Apr",
      "Good Friday · Fri 14 Apr",
    ]);
  });

  it("has a tab from 28 days before to the week's end, if any are saved", () => {
    const shows = (day: string, rows?: PassionWeekRow[]) =>
      view(day, rows).passionWeek !== null;
    expect(shows("2027-03-26")).toBe(false);
    expect(shows("2027-03-27")).toBe(true);
    expect(shows("2027-03-27", [])).toBe(false);
    expect(shows("2027-05-02")).toBe(true);
    expect(shows("2027-05-03")).toBe(false);
  });

  it("keeps anything else on a day of that week out of Coming up", () => {
    // 7 April 2026 was the Tuesday of Passion Week.
    const rest = {
      feasts: [feast("ANNUNCIATION")],
      dated: [dated("2026-04-08", { name: "OTHER", customName: "Visit" })],
    };
    for (const day of ["2026-04-01", "2026-04-10"]) {
      const { passionWeek, comingUp } = view(day, [], rest);
      expect(passionWeek?.map((d) => d.groups[0]!.label)).toEqual([
        "Annunciation Liturgy",
        "Visit",
      ]);
      expect(comingUp).toEqual([]);
    }
    // A year it falls outside the week.
    expect(view("2027-04-01", [], rest).comingUp[0]!.when).toBe("Wed 7 Apr");
  });

  it("pauses the weekly services", () => {
    const pause = (day: string, rows?: PassionWeekRow[]) =>
      view(day, rows).pause;
    const label = "24 Apr – 2 May";
    expect(pause("2027-03-26").state).toBe("none");
    expect(pause("2027-03-27")).toEqual({ state: "upcoming", label });
    expect(pause("2027-03-27", []).state).toBe("none");
    expect(pause("2027-04-24")).toEqual({ state: "now", label });
    // Even with nothing saved: the usual times would be wrong.
    expect(pause("2027-05-02", [])).toEqual({ state: "now", label });
    expect(pause("2027-05-03").state).toBe("none");
  });
});

describe("cancellableDates", () => {
  it("offers the next 8, today included, none in Passion Week", () => {
    const dates = cancellableDates("SUNDAY", "2027-04-12");
    expect(dates.slice(0, 2)).toEqual(["2027-04-18", "2027-05-09"]);
    expect(dates).toHaveLength(8);
    expect(cancellableDates("SUNDAY", "2027-04-18")[0]).toBe("2027-04-18");
  });
});
