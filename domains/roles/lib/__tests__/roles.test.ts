import { GrantRole, ResourceType } from "@prisma/client";
import { ROLES, rank, resourceColumn, resourceIdOf } from "../roles";

const NO_IDS = {
  churchId: null,
  organiserId: null,
  seriesId: null,
  eventId: null,
};

describe("ROLES", () => {
  // The types can't tell when a role is missing from its level's list.
  it("lists every role exactly once", () => {
    expect(Object.values(ROLES).flat().sort()).toEqual(
      Object.values(GrantRole).sort()
    );
  });
});

describe("rank", () => {
  it("orders a level's roles, lowest first", () => {
    expect(rank("CHURCH", "CHURCH_ADMIN")).toBeGreaterThan(
      rank("CHURCH", "CHURCH_EVENT_MANAGER")
    );
  });

  it("is -1 for another level's role", () => {
    expect(rank("CHURCH", "EVENT_MANAGER")).toBe(-1);
  });
});

describe("resourceIdOf", () => {
  it.each(Object.values(ResourceType))(
    "reads back the column resourceColumn sets for %s",
    (type) => {
      const row = { ...NO_IDS, ...resourceColumn({ type, id: "x" }) };
      expect(resourceIdOf(row)).toBe("x");
    }
  );

  it("throws when no id is set", () => {
    expect(() => resourceIdOf(NO_IDS)).toThrow("has no resource");
  });
});
