import { groupByDay } from "../service-times";

describe("groupByDay", () => {
  it("puts services under named days, in the order of the week", () => {
    const groups = groupByDay([
      { id: "a", day: "WEDNESDAY" as const },
      { id: "b", day: "SUNDAY" as const },
      { id: "c", day: "WEDNESDAY" as const },
    ]);

    expect(groups.map((g) => [g.label, g.services.map((s) => s.id)])).toEqual([
      ["Sunday", ["b"]],
      ["Wednesday", ["a", "c"]],
    ]);
  });

  it("has no days without services", () => {
    expect(groupByDay([])).toEqual([]);
  });
});
