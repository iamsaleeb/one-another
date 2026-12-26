import {
  detailLabel,
  PASSION_WEEK_DAYS,
  SERVICE_NAME_IDS,
  SERVICE_NAMES,
  serviceLabel,
  suggestDates,
} from "../names";

describe("service names", () => {
  it("gives each one an id and a label of its own, Other last", () => {
    expect(new Set(SERVICE_NAME_IDS).size).toBe(SERVICE_NAMES.length);
    expect(new Set(SERVICE_NAMES.map((n) => n.label)).size).toBe(
      SERVICE_NAMES.length
    );
    expect(SERVICE_NAME_IDS.at(-1)).toBe("OTHER");
  });

  it("offers these for every week", () => {
    expect(SERVICE_NAMES.filter((n) => n.weekly).map((n) => n.label)).toEqual([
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

describe("suggestDates", () => {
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
    ["UNCTION", "2026-12-26", ["2027-04-23"]],
    ["NEW_YEARS_EVE", "2026-12-26", ["2026-12-31"]],
    ["APOCALYPSE_NIGHT", "2026-12-26", ["2027-04-30"]],
    ["RESURRECTION_LITURGY", "2026-12-26", ["2027-05-01"]],
    ["DIVINE_LITURGY", "2026-12-26", []],
    ["GONE", "2026-12-26", []],
  ])("%s on %s", (name, today, dates) => {
    expect(suggestDates(name, today)).toEqual(dates);
  });
});

describe("PASSION_WEEK_DAYS", () => {
  it("has the nine days, Lazarus Saturday to Easter Sunday", () => {
    expect(PASSION_WEEK_DAYS).toHaveLength(9);
    expect(PASSION_WEEK_DAYS[6]).toEqual({
      label: "Good Friday",
      services: ["GOOD_FRIDAY_PRAYERS", "APOCALYPSE_NIGHT"],
    });
    expect(PASSION_WEEK_DAYS.flatMap((d) => d.services)).toHaveLength(19);
  });
});
