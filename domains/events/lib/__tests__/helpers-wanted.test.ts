import { prismaQuery } from "@casl/prisma";
import { takesHelpers, takesHelpersWhere } from "../helpers-wanted";

const now = new Date("2030-06-01T10:00:00.000Z");
const later = new Date("2030-06-02T10:00:00.000Z");
const earlier = new Date("2030-05-31T10:00:00.000Z");

const kept = { removedAt: null, series: null };

const cases = [
  [
    "upcoming",
    { isDraft: false, datetime: later, cancelledAt: null, ...kept },
    true,
  ],
  [
    "a draft, only for its editors",
    { isDraft: true, datetime: null, cancelledAt: null, ...kept },
    false,
  ],
  [
    "happened",
    { isDraft: false, datetime: earlier, cancelledAt: null, ...kept },
    false,
  ],
  [
    "cancelled",
    { isDraft: false, datetime: later, cancelledAt: earlier, ...kept },
    false,
  ],
  [
    "removed",
    {
      isDraft: false,
      datetime: later,
      cancelledAt: null,
      removedAt: earlier,
      series: null,
    },
    false,
  ],
  [
    "in a removed Series",
    {
      isDraft: false,
      datetime: later,
      cancelledAt: null,
      removedAt: null,
      series: { removedAt: earlier },
    },
    false,
  ],
] as const;

describe("takesHelpers", () => {
  it.each(cases)("%s: %s", (_label, event, expected) => {
    expect(takesHelpers(event, now)).toBe(expected);
  });

  it.each(cases)("the database filter agrees on %s", (_label, event) => {
    const where = takesHelpersWhere(now) as Record<string, unknown>;
    expect(Boolean(prismaQuery(where)(event))).toBe(takesHelpers(event, now));
  });
});
