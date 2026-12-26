import {
  cancellableDates,
  churchNow,
  formatServiceTime,
  isOver,
  scheduleView,
  type DatedRow,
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

describe("coming up", () => {
  const comingUp = (rows: DatedRow[], day: string) =>
    scheduleView([], rows, at(day)).comingUp;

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
      dated("2027-01-06", { name: "NATIVITY", startTime: "20:00" }),
      dated("2027-01-06", { name: "VESPERS", startTime: "18:00" }),
      dated("2027-01-02", { name: "KIAHK_PRAISES", startTime: "21:00" }),
    ];
    expect(comingUp(rows, "2026-12-26").map((g) => g.label)).toEqual([
      "Kiahk Praises (7 & 4)",
      "Vespers",
      "Nativity Liturgy",
    ]);
  });
});

describe("weekly services", () => {
  const days = (rows: WeeklyRow[], day = "2026-12-26") =>
    scheduleView(rows, [], at(day)).weekly;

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
      sunday.groups.map((g) => [g.label, g.lines.map((l) => l.detail)])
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
    expect(sunday.groups).toHaveLength(2);
  });

  it("says which date a service is not on, 28 days ahead", () => {
    const rows = [
      weekly({
        cancellations: [{ date: "2027-01-31" }, { date: "2027-01-03" }],
      }),
    ];
    const notOn = (day: string) => days(rows, day)[0].groups[0].lines[0].notOn;
    expect(notOn("2026-12-26")).toEqual(["Sun 3 Jan"]);
    expect(notOn("2027-01-03")).toEqual(["Sun 3 Jan", "Sun 31 Jan"]);
    expect(notOn("2027-02-01")).toEqual([]);
  });
});

describe("Passion Week", () => {
  const goodFriday = [
    dated("2027-04-30", { name: "APOCALYPSE_NIGHT", startTime: "23:00" }),
    dated("2027-04-30", { name: "GOOD_FRIDAY_PRAYERS", language: "ARABIC" }),
    dated("2027-04-30", { name: "GOOD_FRIDAY_PRAYERS", language: "ENGLISH" }),
    dated("2027-04-26", { name: "MORNING_PASCHA" }),
  ];
  const view = (day: string, rows = goodFriday) =>
    scheduleView([weekly()], rows, at(day));

  it("lists the week by day, naming its feasts", () => {
    const days = view("2027-04-01").passionWeek;
    expect(days?.map((d) => d.label)).toEqual([
      "Mon 26 Apr",
      "Good Friday · Fri 30 Apr",
    ]);
    expect(days?.[1].groups.map((g) => [g.label, g.lines.length])).toEqual([
      ["Good Friday Prayers", 2],
      ["Apocalypse Night", 1],
    ]);
  });

  it("has a tab from 28 days before to the week's end, if any are saved", () => {
    const shows = (day: string, rows?: DatedRow[]) =>
      view(day, rows).passionWeek !== null;
    expect(shows("2027-03-26")).toBe(false);
    expect(shows("2027-03-27")).toBe(true);
    expect(shows("2027-03-27", [])).toBe(false);
    expect(shows("2027-05-02")).toBe(true);
    expect(shows("2027-05-03")).toBe(false);
  });

  it("keeps a fixed feast in that week out of Coming up", () => {
    // 7 April 2026 was the Tuesday of Passion Week.
    const { passionWeek, comingUp } = view("2026-04-01", [
      dated("2026-04-07", { name: "ANNUNCIATION" }),
    ]);
    expect(passionWeek?.[0].groups[0].label).toBe("Annunciation Liturgy");
    expect(comingUp).toEqual([]);
  });

  it("pauses the weekly services", () => {
    const pause = (day: string, rows?: DatedRow[]) => view(day, rows).pause;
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
