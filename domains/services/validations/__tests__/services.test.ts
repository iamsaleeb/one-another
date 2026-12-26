import {
  datedServiceSchema,
  feastServiceSchema,
  passionWeekSchema,
  specialServiceSchema,
  weeklyServiceSchema,
} from "../services";

const fields = {
  name: "DIVINE_LITURGY",
  customName: "",
  language: "",
  note: "",
  startTime: "08:00",
  endTime: "11:00",
};
const weekly = (patch: object = {}) =>
  weeklyServiceSchema.safeParse({ ...fields, day: "SUNDAY", ...patch });
const special = (patch: object) =>
  specialServiceSchema.safeParse({ ...fields, date: "", ...patch });
const passion = (services: object[]) =>
  passionWeekSchema.safeParse({
    loadedIds: [],
    services: services.map((s) => ({ ...fields, day: "GOOD_FRIDAY", ...s })),
  });
const issues = (
  result: ReturnType<typeof weekly | typeof special | typeof passion>
) => result.error?.issues.map((i) => [i.path.join("."), i.message]);

describe("a service", () => {
  it("needs a name of its own only when it is Other", () => {
    expect(issues(weekly({ name: "OTHER", customName: " " }))).toEqual([
      ["customName", "Name is required"],
    ]);
    expect(weekly({ customName: "Left over" }).data?.customName).toBe("");
    expect(weekly({ name: "OTHER", customName: "Hymns" }).data).toEqual(
      expect.objectContaining({ name: "OTHER", customName: "Hymns" })
    );
    expect(weekly({ name: "MASS" }).success).toBe(false);
  });

  it("needs a real start time", () => {
    expect(issues(weekly({ startTime: "" }))).toEqual([
      ["startTime", "Start time is required"],
    ]);
    expect(issues(weekly({ startTime: "25:00" }))).toEqual([
      ["startTime", "Enter a time"],
    ]);
  });

  it("may have no end", () => {
    expect(weekly({ endTime: "" }).data?.endTime).toBeNull();
    expect(issues(weekly({ endTime: "24:00" }))).toEqual([
      ["endTime", "Enter a time"],
    ]);
  });

  it.each([
    ["23:00", "04:00"], // Apocalypse Night
    ["19:00", "00:00"],
    ["18:00", "06:00"],
    ["06:00", "20:00"],
  ])("may run from %s to %s, past midnight included", (startTime, endTime) => {
    expect(weekly({ startTime, endTime }).success).toBe(true);
  });

  it.each([
    ["08:00", "07:00"],
    ["08:00", "08:00"],
    ["10:00", "01:00"], // meant 1 pm
    ["18:00", "07:00"], // meant 7 pm
  ])("may not run from %s to %s", (startTime, endTime) => {
    expect(issues(weekly({ startTime, endTime }))).toEqual([
      ["endTime", "End must be after the start"],
    ]);
  });

  it("accepts what it returned, as the server checks it again", () => {
    const once = weekly({ endTime: "" }).data;
    expect(weeklyServiceSchema.parse(once)).toEqual(once);
  });
});

describe("a special service", () => {
  it("needs a day that is real, unless it is a feast", () => {
    for (const date of ["2027-02-30", "tomorrow", ""])
      expect(issues(special({ date }))).toEqual([["date", "Enter a date"]]);
    expect(special({ date: "2028-02-29" }).success).toBe(true);
    expect(special({ name: "NATIVITY" }).success).toBe(true);
  });

  it("is saved as a feast without a date or a name of its own", () => {
    const nativity = special({ name: "NATIVITY", date: "2027-01-06" }).data;
    expect(feastServiceSchema.parse(nativity)).toEqual({
      name: "NATIVITY",
      language: "",
      note: "",
      startTime: "08:00",
      endTime: "11:00",
    });
  });

  it("is only one or the other", () => {
    const date = "2027-01-06";
    const dated = { ...fields, date };
    expect(datedServiceSchema.safeParse(dated).success).toBe(true);
    expect(
      datedServiceSchema.safeParse({ ...dated, name: "NATIVITY" }).success
    ).toBe(false);
    expect(feastServiceSchema.safeParse(fields).success).toBe(false);
    expect(weekly({ name: "NATIVITY" }).success).toBe(false);
    // Good Friday's are set up with the rest of Passion Week.
    expect(special({ name: "GOOD_FRIDAY_PRAYERS", date }).success).toBe(false);
    expect(passion([{ name: "NATIVITY" }]).success).toBe(false);
  });
});

describe("Passion Week", () => {
  it("drops the rows left without times", () => {
    const result = passion([
      { startTime: "", endTime: "" },
      { name: "APOCALYPSE_NIGHT", startTime: "23:00", endTime: "04:00" },
      { name: "OTHER", startTime: "", endTime: null },
    ]);
    expect(result.data?.services.map((s) => s.name)).toEqual([
      "APOCALYPSE_NIGHT",
    ]);
  });

  it("points at the row with only an end", () => {
    expect(
      issues(passion([{ startTime: "", endTime: "" }, { startTime: "" }]))
    ).toEqual([["services.1.startTime", "Start time is required"]]);
  });
});
