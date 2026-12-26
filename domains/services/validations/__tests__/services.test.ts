import {
  datedServiceSchema,
  passionWeekSchema,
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
const dated = (dates: unknown) =>
  datedServiceSchema.safeParse({ ...fields, dates });
const passion = (services: object[]) =>
  passionWeekSchema.safeParse({
    from: "2027-04-24",
    loadedIds: [],
    services: services.map((s) => ({ ...fields, date: "2027-04-30", ...s })),
  });
const issues = (
  result: ReturnType<typeof weekly | typeof dated | typeof passion>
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

  it("may have no end, or one the next day, but not its start", () => {
    expect(weekly({ endTime: "" }).data?.endTime).toBeNull();
    expect(weekly({ endTime: "02:00" }).success).toBe(true);
    expect(issues(weekly({ endTime: "08:00" }))).toEqual([
      ["endTime", "End must differ from the start"],
    ]);
  });

  it("accepts what it returned, as the server checks it again", () => {
    const once = weekly({ endTime: "" }).data;
    expect(weeklyServiceSchema.parse(once)).toEqual(once);
  });
});

describe("dates", () => {
  it("refuses a day that isn't real", () => {
    for (const day of ["2027-02-30", "tomorrow", ""])
      expect(issues(dated([day]))).toEqual([["dates.0", "Enter a date"]]);
  });

  it("takes 1 to 10, and each once", () => {
    expect(dated([]).success).toBe(false);
    expect(dated(["2027-01-02", "2027-01-02"]).data?.dates).toEqual([
      "2027-01-02",
    ]);
    const eleven = Array.from({ length: 11 }, (_, i) => `2027-01-${10 + i}`);
    expect(dated(eleven).success).toBe(false);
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
