import type { z } from "zod";
import {
  checkDetails,
  detailsDefaults,
  readDetails,
} from "@/domains/events/categories/details";
import { CATEGORIES } from "@/domains/events/categories";
import { camp } from "@/domains/events/categories/camp/definition";

const agenda = [{ id: "a1", date: "2030-06-01", title: "Worship" }];
const read = (raw: unknown, isDraft = false) =>
  readDetails({ id: "e1", category: "CAMP", categoryDetails: raw, isDraft });

let errors: jest.SpyInstance;
beforeEach(() => {
  errors = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

describe("every Category with details", () => {
  it.each(CATEGORIES.filter((c) => "details" in c).map((c) => [c.id, c]))(
    "%s: its defaults pass both what publishing and drafts accept",
    (_, category) => {
      const { details } = category as typeof camp;
      expect(details.schema.safeParse(details.defaults).success).toBe(true);
      expect(details.draft.safeParse(details.defaults).success).toBe(true);
    }
  );
});

describe("checkDetails", () => {
  it("stores details with their version", () => {
    expect(checkDetails("CAMP", { agenda }, { draft: false })).toEqual({
      value: { v: 1, agenda },
    });
  });

  it("starts from the Category's defaults when none were sent", () => {
    expect(checkDetails("CAMP", undefined, { draft: false })).toEqual({
      value: { v: 1, agenda: [] },
    });
  });

  it("stores {} for a Category without details, or none", () => {
    for (const id of ["BIBLE_STUDY", "", undefined, "GONE"]) {
      expect(checkDetails(id, { agenda }, { draft: false })).toEqual({
        value: {},
      });
    }
  });

  it("reports issues at their place in the details", () => {
    const result = checkDetails(
      "CAMP",
      { agenda: [{ ...agenda[0], title: "" }] },
      { draft: false }
    );
    expect(result).toEqual({
      issues: [
        expect.objectContaining({ path: ["agenda", 0, "title"] }),
      ] as z.core.$ZodIssue[],
    });
  });

  it("holds a draft to the limits only", () => {
    const halfDone = { agenda: [{ id: "a1" }] };
    expect(checkDetails("CAMP", halfDone, { draft: true })).toEqual({
      value: { v: 1, agenda: [{ id: "a1", date: "", title: "" }] },
    });
    expect("issues" in checkDetails("CAMP", halfDone, { draft: false })).toBe(
      true
    );
  });
});

describe("readDetails", () => {
  it("reads details at the current version", () => {
    expect(read({ v: 1, agenda })).toEqual({ agenda });
    expect(errors).not.toHaveBeenCalled();
  });

  it("is null for a Category without details, without reporting", () => {
    expect(
      readDetails({
        id: "e1",
        category: "BIBLE_STUDY",
        categoryDetails: {},
        isDraft: false,
      })
    ).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it.each([
    ["not an object", "nope"],
    ["an array", [1]],
    ["unversioned, with no migration", { agenda }],
    ["from a newer version", { v: 2, agenda }],
    ["invalid", { v: 1, agenda: "nope" }],
  ])("reports details that are %s, and gives none", (_, raw) => {
    expect(read(raw)).toBeNull();
    expect(errors).toHaveBeenCalledTimes(1);
    expect(errors.mock.calls[0].slice(0, 3)).toEqual([
      "[category-details] Event %s (%s): %s",
      "e1",
      "CAMP",
    ]);
  });

  it("reads a draft's half-filled details only as a draft", () => {
    const raw = { v: 1, agenda: [{ id: "a1", date: "", title: "" }] };
    expect(read(raw, true)).toEqual(raw.agenda && { agenda: raw.agenda });
    expect(read(raw, false)).toBeNull();
  });

  it("brings an older version up to date", () => {
    const migrate = jest.fn((raw: Record<string, unknown>) => ({
      agenda: raw.items,
    }));
    const original = camp.details;
    Object.assign(camp, {
      details: { ...original, v: 2, migrate },
    });
    try {
      expect(read({ v: 1, items: agenda })).toEqual({ agenda });
      expect(migrate).toHaveBeenCalledWith({ items: agenda }, 1);
    } finally {
      Object.assign(camp, { details: original });
    }
  });
});

describe("detailsDefaults", () => {
  it("gives a fresh copy of the Category's defaults", () => {
    const a = detailsDefaults("CAMP");
    expect(a).toEqual({ agenda: [] });
    expect(a).not.toBe(camp.details.defaults);
    expect(detailsDefaults("BIBLE_STUDY")).toEqual({});
  });
});

describe("Christmas Carols details", () => {
  const route = [
    { id: "s1", place: " Oak Street ", time: "18:30" },
    { id: "s2", place: "Town square", time: "" },
  ];

  it("stores the route in order, trimmed, and what to bring", () => {
    expect(
      checkDetails(
        "CHRISTMAS_CAROLS",
        { route, bring: " Torch " },
        { draft: false }
      )
    ).toEqual({
      value: {
        v: 1,
        route: [{ ...route[0], place: "Oak Street" }, route[1]],
        bring: "Torch",
      },
    });
  });

  it("needs each stop named, and any time to be a time, to publish", () => {
    const result = checkDetails(
      "CHRISTMAS_CAROLS",
      { route: [{ id: "s1", place: " ", time: "6pm" }] },
      { draft: false }
    );
    expect(
      "issues" in result && result.issues.map((i) => i.path.join("."))
    ).toEqual(["route.0.place", "route.0.time"]);
  });

  it("lets a draft hold an unnamed stop", () => {
    expect(
      checkDetails(
        "CHRISTMAS_CAROLS",
        { route: [{ id: "s1" }] },
        { draft: true }
      )
    ).toEqual({
      value: { v: 1, route: [{ id: "s1", place: "" }], bring: "" },
    });
  });
});
