import { dayHeading, groupByDay } from "../by-day";

const SYDNEY = "Australia/Sydney";
const TODAY = "2026-12-20";

const event = (id: string, start: string | null, end?: string) => ({
  id,
  datetime: start ? new Date(start) : null,
  endDatetime: end ? new Date(end) : null,
});

const ids = (groups: ReturnType<typeof groupByDay<ReturnType<typeof event>>>) =>
  groups.map(({ day, events }) => [day, events.map((e) => e.id)]);

describe("groupByDay", () => {
  it("puts each Event under the day it starts, in the order given", () => {
    const events = [
      event("a", "2026-12-20T06:00:00Z"),
      event("b", "2026-12-20T08:00:00Z"),
      event("c", "2026-12-23T08:00:00Z"),
    ];
    expect(ids(groupByDay(events, SYDNEY, TODAY))).toEqual([
      ["2026-12-20", ["a", "b"]],
      ["2026-12-23", ["c"]],
    ]);
  });

  it("takes the days in the given timezone", () => {
    // 9am on the 21st in Sydney is still the 20th in UTC.
    const events = [event("a", "2026-12-20T22:00:00Z")];
    expect(groupByDay(events, SYDNEY, TODAY)[0].day).toBe("2026-12-21");
    expect(groupByDay(events, "UTC", TODAY)[0].day).toBe("2026-12-20");
  });

  it("lists an Event still running from an earlier day under today", () => {
    const events = [
      event("camp", "2026-12-18T06:00:00Z", "2026-12-21T06:00:00Z"),
      event("a", "2026-12-20T06:00:00Z", "2026-12-20T08:00:00Z"),
    ];
    expect(ids(groupByDay(events, SYDNEY, TODAY))).toEqual([
      ["2026-12-20", ["camp", "a"]],
    ]);
  });

  it("leaves a draft whose dates have passed on its own day", () => {
    const events = [
      event("draft", "2026-12-18T06:00:00Z", "2026-12-18T08:00:00Z"),
      event("no-end", "2026-12-19T06:00:00Z"),
    ];
    expect(ids(groupByDay(events, SYDNEY, TODAY))).toEqual([
      ["2026-12-18", ["draft"]],
      ["2026-12-19", ["no-end"]],
    ]);
  });

  it("keeps the days in order when a camp moves to today", () => {
    const events = [
      event("camp", "2026-12-18T06:00:00Z", "2026-12-22T06:00:00Z"),
      event("ended", "2026-12-19T06:00:00Z", "2026-12-19T08:00:00Z"),
      event("a", "2026-12-20T06:00:00Z", "2026-12-20T08:00:00Z"),
      event("undated", null),
    ];
    expect(ids(groupByDay(events, SYDNEY, TODAY))).toEqual([
      ["2026-12-19", ["ended"]],
      ["2026-12-20", ["camp", "a"]],
      [null, ["undated"]],
    ]);
  });

  it("keeps drafts with no date together", () => {
    const events = [event("a", null), event("b", null)];
    expect(ids(groupByDay(events, SYDNEY, TODAY))).toEqual([
      [null, ["a", "b"]],
    ]);
  });
});

describe("dayHeading", () => {
  it.each([
    ["2026-12-20", { title: "Today", date: "Sun 20 December" }],
    ["2026-12-21", { title: "Tomorrow", date: "Mon 21 December" }],
    ["2026-12-23", { title: "Wed 23 December" }],
    ["2026-12-19", { title: "Sat 19 December" }],
    [null, { title: "Date TBD" }],
  ])("heads %s", (day, heading) => {
    expect(dayHeading(day, TODAY)).toEqual(heading);
  });

  it("sees tomorrow across the end of a year", () => {
    expect(dayHeading("2027-01-01", "2026-12-31").title).toBe("Tomorrow");
  });

  it("shows the date alone while today is unknown", () => {
    expect(dayHeading("2026-12-20", null)).toEqual({
      title: "Sun 20 December",
    });
  });
});
