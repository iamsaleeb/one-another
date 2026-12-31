import { prismaQuery } from "@casl/prisma";
import { isListed, listedSeries } from "../visibility";

const then = new Date("2030-06-01T10:00:00.000Z");

describe("isListed agrees with listedSeries", () => {
  it.each([
    ["running", { removedAt: null, cancelledAt: null }, true],
    ["cancelled", { removedAt: null, cancelledAt: then }, false],
    ["removed", { removedAt: then, cancelledAt: null }, false],
    ["both", { removedAt: then, cancelledAt: then }, false],
  ])("%s", (_name, series, listed) => {
    expect(isListed(series)).toBe(listed);
    expect(prismaQuery(listedSeries)(series)).toBe(listed);
  });
});
