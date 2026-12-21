/**
 * @jest-environment node
 */

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: jest.fn(),
}));
jest.mock("@/lib/db", () => ({ prisma: { $queryRaw: jest.fn() } }));

import { prisma } from "@/lib/db";
import { GET } from "../route";

const mockQuery = prisma.$queryRaw as jest.Mock;

it("is healthy when the migration is found", async () => {
  mockQuery.mockResolvedValue([{ "?column?": 1 }]);
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

it("is unhealthy, without saying why, when the database doesn't", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  const failure = new Error("connect ECONNREFUSED db.internal:5432");
  mockQuery.mockRejectedValue(failure);
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ ok: false });
  expect(error).toHaveBeenCalledWith(
    "[health] database check failed:",
    failure
  );
});
