import {
  isPubliclyVisible,
  isRemoved,
  publicEvent,
  upcomingPublicEvents,
} from "../visibility";

const removedAt = new Date("2030-01-01T00:00:00.000Z");
const published = { isDraft: false, removedAt: null, series: null };

const cases = [
  ["published, in no Series", published, true],
  ["in a Series", { ...published, series: { removedAt: null } }, true],
  ["a draft", { ...published, isDraft: true }, false],
  ["removed", { ...published, removedAt }, false],
  ["in a removed Series", { ...published, series: { removedAt } }, false],
] as const;

describe("public Event visibility", () => {
  it.each(cases)("%s: %s", (_label, event, expected) => {
    expect(isPubliclyVisible(event)).toBe(expected);
  });

  it("a draft is not removed", () => {
    expect(isRemoved({ ...published })).toBe(false);
    expect(isRemoved({ removedAt, series: null })).toBe(true);
    expect(isRemoved({ removedAt: null, series: { removedAt } })).toBe(true);
  });

  it("leaves OR free, which callers set beside it", () => {
    expect(publicEvent).not.toHaveProperty("OR");
    expect(upcomingPublicEvents()).not.toHaveProperty("OR");
  });

  it("upcoming public Events have not ended yet, so Live ones stay listed", () => {
    const before = Date.now();
    const where = upcomingPublicEvents();
    expect(where.isDraft).toBe(false);
    expect(where.endDatetime.gt.getTime()).toBeGreaterThanOrEqual(before);
  });
});
