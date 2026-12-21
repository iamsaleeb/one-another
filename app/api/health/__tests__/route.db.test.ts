jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  connection: jest.fn(),
}));

import nextConfig from "@/next.config";
import { GET } from "../route";

const original = process.env.LATEST_MIGRATION;
afterEach(() => {
  if (original === undefined) delete process.env.LATEST_MIGRATION;
  else process.env.LATEST_MIGRATION = original;
});

it("is healthy on a database with the newest migration", async () => {
  process.env.LATEST_MIGRATION = nextConfig.env?.LATEST_MIGRATION;
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
});

it("is unhealthy, without saying why, on a database missing it", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  process.env.LATEST_MIGRATION = "29990101000000_not_applied";
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ ok: false });
  expect(error).toHaveBeenCalledWith(
    "[health] migration not applied:",
    "29990101000000_not_applied"
  );
});
