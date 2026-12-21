// Searching for and choosing addresses, with the address service faked.
jest.mock("@/domains/roles/lib/get-ability", () => ({
  getAbility: jest.fn(),
  getSessionUserId: jest.fn(),
}));
jest.mock("../provider", () => ({ addressProvider: jest.fn() }));

import { prisma } from "@/lib/db";
import { grants, signInAs } from "@/domains/roles/testing";
import {
  chooseAddressAction,
  suggestAddressesAction,
} from "../actions/addresses";
import { addressProvider } from "../provider";
import { SAMPLE_PLACES } from "../provider/sample";
import { AddressProviderError } from "../provider/types";

const suggest = jest.fn();
const lookUp = jest.fn();
const session = "session-1";
const [townHall] = SAMPLE_PLACES;
const admin = grants({ church: [{ churchId: "c1", role: "CHURCH_ADMIN" }] });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (addressProvider as jest.Mock).mockReturnValue({ suggest, lookUp });
  signInAs("admin", admin);
});
afterEach(() => jest.restoreAllMocks());

it.each([
  ["a guest", null],
  ["a member who runs nothing", "member"],
])("spends none of the daily allowance on %s", async (_, userId) => {
  signInAs(userId);
  const refused = { error: "Unauthorised." };
  expect(await suggestAddressesAction({ text: "483 George", session })).toEqual(
    refused
  );
  expect(await chooseAddressAction({ placeId: "p", session })).toEqual(refused);
  expect(suggest).not.toHaveBeenCalled();
  expect(lookUp).not.toHaveBeenCalled();
});

it("doesn't search for fewer than three letters", async () => {
  expect(await suggestAddressesAction({ text: " 48 ", session })).toEqual({
    suggestions: [],
  });
  expect(suggest).not.toHaveBeenCalled();
});

it("says when the day's allowance has run out", async () => {
  suggest.mockRejectedValue(new AddressProviderError("429", "limit"));
  expect(await suggestAddressesAction({ text: "483 George", session })).toEqual(
    { error: expect.stringContaining("limit for today") }
  );
});

it("keeps one row per place, however often it is chosen", async () => {
  lookUp.mockResolvedValue(townHall);
  const first = await chooseAddressAction({ placeId: "p", session });
  const again = await chooseAddressAction({ placeId: "p", session });
  expect(first).toEqual({
    address: {
      id: expect.any(String),
      label: "483 George St, Sydney, NSW 2000",
    },
  });
  expect(again).toEqual(first);
  expect(await prisma.address.findMany()).toEqual([
    expect.objectContaining({
      latitude: townHall.latitude,
      longitude: townHall.longitude,
      googlePlaceId: townHall.googlePlaceId,
      lookedUpAt: expect.any(Date),
    }),
  ]);
});

it("refuses a whole suburb, and a place that has gone", async () => {
  lookUp.mockResolvedValueOnce({ ...townHall, precise: false });
  expect(await chooseAddressAction({ placeId: "p", session })).toEqual({
    error: expect.stringContaining("whole street or suburb"),
  });
  lookUp.mockResolvedValueOnce(null);
  expect(await chooseAddressAction({ placeId: "p", session })).toEqual({
    error: expect.stringContaining("couldn't be found"),
  });
  expect(await prisma.address.count()).toBe(0);
});
