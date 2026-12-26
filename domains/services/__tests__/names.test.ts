import {
  detailLabel,
  FEAST_NAMES,
  feastDates,
  isFeast,
  PASSION_WEEK_DAYS,
  PASSION_WEEK_NAMES,
  REGULAR_NAMES,
  SERVICE_NAMES,
  serviceLabel,
} from "../names";

describe("service names", () => {
  it("gives each one an id and a label of its own, Other last", () => {
    expect(new Set(SERVICE_NAMES.map((n) => n.id)).size).toBe(
      SERVICE_NAMES.length
    );
    expect(new Set(SERVICE_NAMES.map((n) => n.label)).size).toBe(
      SERVICE_NAMES.length
    );
    expect(SERVICE_NAMES.at(-1)?.id).toBe("OTHER");
  });

  it("offers these for every week, and for one date", () => {
    expect(REGULAR_NAMES.map((n) => n.label)).toEqual([
      "Divine Liturgy",
      "Vespers",
      "Matins",
      "Midnight Praises (Tasbeha)",
      "Sunday School",
      "Other",
    ]);
  });

  it("labels a service, one the admin named included", () => {
    expect(serviceLabel({ name: "VESPERS", customName: "" })).toBe("Vespers");
    expect(serviceLabel({ name: "OTHER", customName: "Hymns Class" })).toBe(
      "Hymns Class"
    );
    expect(serviceLabel({ name: "GONE", customName: "" })).toBe("Service");
  });

  it("says who a service is for and its language", () => {
    expect(detailLabel({ language: "ENGLISH", note: "Kids" })).toBe(
      "Kids · English"
    );
    expect(detailLabel({ language: "ARABIC", note: "" })).toBe("Arabic");
    expect(detailLabel({ language: "", note: "" })).toBe("");
  });
});

describe("feasts", () => {
  it("are the names with dates of their own, apart from Passion Week's", () => {
    expect(isFeast("NATIVITY")).toBe(true);
    expect(isFeast("DIVINE_LITURGY")).toBe(false);
    expect(isFeast("APOCALYPSE_NIGHT")).toBe(false);
    const passionWeek = PASSION_WEEK_NAMES.map((n) => n.id);
    expect(passionWeek).toEqual(
      expect.arrayContaining(PASSION_WEEK_DAYS.flatMap((d) => d.services))
    );
    expect(FEAST_NAMES.filter((n) => passionWeek.includes(n.id))).toEqual([]);
    expect(
      new Set([...REGULAR_NAMES, ...FEAST_NAMES, ...PASSION_WEEK_NAMES]).size
    ).toBe(SERVICE_NAMES.length);
  });
});

describe("feastDates", () => {
  it.each([
    ["NATIVITY", "2026-12-26", ["2027-01-06"]],
    ["NATIVITY", "2027-01-06", ["2027-01-06"]],
    ["NATIVITY", "2027-01-07", ["2028-01-06"]],
    ["EPIPHANY", "2026-12-26", ["2027-01-18"]],
    ["ANNUNCIATION", "2026-12-26", ["2027-04-07"]],
    ["KIAHK_PRAISES", "2026-12-26", ["2026-12-26", "2027-01-02"]],
    // The last Saturday has gone, so next year's.
    [
      "KIAHK_PRAISES",
      "2027-01-03",
      ["2027-12-11", "2027-12-18", "2027-12-25", "2028-01-01"],
    ],
    ["JONAHS_FAST", "2026-12-26", ["2027-02-22", "2027-02-23", "2027-02-24"]],
    // Once it has begun, the days that are left.
    ["JONAHS_FAST", "2027-02-23", ["2027-02-23", "2027-02-24"]],
    ["JONAHS_FAST", "2027-02-25", ["2028-02-07", "2028-02-08", "2028-02-09"]],
    ["UNCTION", "2026-12-26", ["2027-04-23"]],
    ["NEW_YEARS_EVE", "2026-12-26", ["2026-12-31"]],
    ["DIVINE_LITURGY", "2026-12-26", []],
    ["GONE", "2026-12-26", []],
  ])("%s on %s", (name, today, dates) => {
    expect(feastDates(name, today)).toEqual(dates);
  });
});

describe("PASSION_WEEK_DAYS", () => {
  it("has the nine days, Lazarus Saturday to Easter Sunday", () => {
    expect(PASSION_WEEK_DAYS).toHaveLength(9);
    expect(PASSION_WEEK_DAYS[6]).toEqual({
      day: "GOOD_FRIDAY",
      label: "Good Friday",
      services: ["GOOD_FRIDAY_PRAYERS", "APOCALYPSE_NIGHT"],
    });
    expect(PASSION_WEEK_DAYS.flatMap((d) => d.services)).toHaveLength(19);
  });
});
