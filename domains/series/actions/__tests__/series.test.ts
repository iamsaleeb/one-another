// The actions only check the session and the input's shape, then hand over to
// the Series lifecycle (tested against a real database in cancel.db.test.ts).
jest.mock("next/navigation", () => ({
  redirect: jest.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));

jest.mock("@/domains/series/lifecycle", () => ({
  createSeries: jest.fn(),
  saveSeries: jest.fn(),
  cancelSeries: jest.fn(),
  uncancelSeries: jest.fn(),
  deleteSeries: jest.fn(),
  followSeries: jest.fn(),
  unfollowSeries: jest.fn(),
}));

import { redirect } from "next/navigation";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import * as lifecycle from "@/domains/series/lifecycle";
import {
  cancelSeriesAction,
  deleteSeriesAction,
  uncancelSeriesAction,
} from "../series";

const mockRedirect = redirect as unknown as jest.Mock;
const mockSession = getSessionUserId as jest.Mock;
const mocked = lifecycle as jest.Mocked<typeof lifecycle>;

async function redirectedTo(run: () => Promise<unknown>) {
  await expect(run()).rejects.toThrow("NEXT_REDIRECT");
  return mockRedirect.mock.calls.at(-1)?.[0];
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSession.mockResolvedValue("user-1");
});

it("cancelSeriesAction needs a reason", async () => {
  expect(await cancelSeriesAction("s1", { reason: "  " })).toEqual({
    fieldErrors: { reason: ["Give attendees a reason"] },
  });
  expect(mocked.cancelSeries).not.toHaveBeenCalled();
});

describe.each([
  [
    "cancelSeriesAction",
    () => cancelSeriesAction("s1", { reason: "No leader" }),
    "cancelSeries",
    "/series/s1",
  ],
  [
    "uncancelSeriesAction",
    () => uncancelSeriesAction("s1"),
    "uncancelSeries",
    "/series/s1",
  ],
  [
    "deleteSeriesAction",
    () => deleteSeriesAction("s1"),
    "deleteSeries",
    "/manage/events",
  ],
] as const)("%s", (_name, run, fn, success) => {
  it(`redirects to ${success} on success`, async () => {
    mocked[fn].mockResolvedValue({});
    expect(await redirectedTo(run)).toBe(success);
  });

  it("returns why it was refused", async () => {
    mocked[fn].mockResolvedValue({ error: "Unauthorised." });
    expect(await run()).toEqual({ error: "Unauthorised." });
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects a guest home without acting", async () => {
    mockSession.mockResolvedValue(null);
    expect(await redirectedTo(run)).toBe("/");
    expect(mocked[fn]).not.toHaveBeenCalled();
  });
});
