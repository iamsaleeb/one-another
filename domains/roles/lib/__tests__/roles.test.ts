import { GrantRole, ResourceType } from "@prisma/client";
import {
  ROLES,
  grantKey,
  grantRow,
  onAnyOf,
  rank,
  requestKey,
  resourceColumn,
  resourceIdOf,
} from "../roles";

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
      rank("CHURCH", "CHURCH_TEAM")
    );
    expect(rank("EVENT", "EVENT_MANAGER")).toBeGreaterThan(
      rank("EVENT", "EVENT_EDITOR")
    );
    expect(rank("EVENT", "EVENT_EDITOR")).toBeGreaterThan(
      rank("EVENT", "EVENT_HELPER")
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

  it("throws unless exactly one id is set", () => {
    expect(() => resourceIdOf(NO_IDS)).toThrow("found 0");
    expect(() =>
      resourceIdOf({ ...NO_IDS, churchId: "c1", eventId: "e1" })
    ).toThrow("found 2");
  });
});

describe("grantRow", () => {
  it("sets the one column of the resource", () => {
    expect(
      grantRow({ type: "SERIES", id: "s1" }, "u1", "SERIES_MANAGER")
    ).toEqual({
      userId: "u1",
      role: "SERIES_MANAGER",
      assignedBy: null,
      seriesId: "s1",
    });
  });

  // The database doesn't check it, so every Grant written must come through
  // here.
  it.each(Object.values(ResourceType))(
    "refuses every other kind's role on %s",
    (type) => {
      for (const role of Object.values(GrantRole).filter(
        (r) => rank(type, r) < 0
      ))
        expect(() => grantRow({ type, id: "x" }, "u1", role)).toThrow(
          `${role} is not a role on ${type}`
        );
    }
  );
});

describe("onAnyOf", () => {
  it("filters on each id that is set", () => {
    expect(onAnyOf({ churchId: "c1", seriesId: null, eventId: "e1" })).toEqual([
      { churchId: "c1" },
      { eventId: "e1" },
    ]);
  });
});

describe("unique keys", () => {
  it("name the compound key of the resource's column", () => {
    expect(grantKey({ type: "ORGANISER", id: "o1" }, "u1")).toEqual({
      userId_organiserId: { userId: "u1", organiserId: "o1" },
    });
    expect(requestKey({ type: "EVENT", id: "e1" }, "u1")).toEqual({
      requesterId_eventId: { requesterId: "u1", eventId: "e1" },
    });
  });
});
