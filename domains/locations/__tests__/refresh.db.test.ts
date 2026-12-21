// Google's terms: coordinates are looked up again, or dropped, in 30 days.
jest.mock("../provider", () => ({ addressProvider: jest.fn() }));

import { prisma } from "@/lib/db";
import { makeAddress, makeChurch } from "@/test/db/factories";
import { addressProvider } from "../provider";
import { SAMPLE_PLACES } from "../provider/sample";
import { AddressProviderError } from "../provider/types";
import { refreshAddresses } from "../refresh";

const lookUp = jest.fn();
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const at = { latitude: -33, longitude: 151 };
const find = (id: string) =>
  prisma.address.findUniqueOrThrow({ where: { id } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (addressProvider as jest.Mock).mockReturnValue({ lookUp });
});

it("looks up only what is due, and keeps its stored id", async () => {
  await makeChurch("old", {
    ...at,
    googlePlaceId: "g-old",
    lookedUpAt: daysAgo(21),
  });
  await makeChurch("new", {
    ...at,
    googlePlaceId: "g-new",
    lookedUpAt: daysAgo(19),
  });
  // Typed in before addresses came from Google: nothing to look up.
  await makeChurch("typed");
  lookUp.mockResolvedValue({ ...SAMPLE_PLACES[0], googlePlaceId: "renamed" });

  expect(await refreshAddresses()).toMatchObject({ refreshed: 1, failed: 0 });
  expect(lookUp.mock.calls).toEqual([["g-old"]]);
  const old = await find("address-old");
  expect(old).toMatchObject({
    googlePlaceId: "g-old",
    latitude: SAMPLE_PLACES[0].latitude,
  });
  expect(old.lookedUpAt?.getTime()).toBeGreaterThan(daysAgo(1).getTime());
});

it("removes an old address nothing uses, without looking it up", async () => {
  await makeAddress("unused", { googlePlaceId: "g", lookedUpAt: daysAgo(21) });
  await makeAddress("just-picked", {
    googlePlaceId: "g2",
    lookedUpAt: new Date(),
  });
  expect(await refreshAddresses()).toMatchObject({ removed: 1 });
  expect(lookUp).not.toHaveBeenCalled();
  expect(await prisma.address.findMany({ select: { id: true } })).toEqual([
    { id: "just-picked" },
  ]);
});

it("drops coordinates it couldn't refresh in time, and recovers later", async () => {
  await makeChurch("a", {
    ...at,
    googlePlaceId: "ga",
    lookedUpAt: daysAgo(30),
  });
  await makeChurch("b", {
    ...at,
    googlePlaceId: "gb",
    lookedUpAt: daysAgo(25),
  });
  lookUp.mockRejectedValue(new AddressProviderError("429", "limit"));

  expect(await refreshAddresses()).toMatchObject({ failed: 1, dropped: 1 });
  // It stops at the limit rather than asking for every address.
  expect(lookUp).toHaveBeenCalledTimes(1);
  expect(await find("address-a")).toMatchObject({
    latitude: null,
    longitude: null,
    googlePlaceId: "ga",
  });
  expect(await find("address-b")).toMatchObject(at);

  lookUp.mockResolvedValue(SAMPLE_PLACES[0]);
  expect(await refreshAddresses()).toMatchObject({ refreshed: 2 });
  expect((await find("address-a")).latitude).not.toBeNull();
});

it("carries on past an address that can't be refreshed", async () => {
  await makeChurch("a", {
    ...at,
    googlePlaceId: "ga",
    lookedUpAt: daysAgo(30),
  });
  await makeChurch("b", {
    ...at,
    googlePlaceId: "gb",
    lookedUpAt: daysAgo(25),
  });
  lookUp
    .mockRejectedValueOnce(new Error("unexpected"))
    .mockResolvedValueOnce(SAMPLE_PLACES[0]);
  expect(await refreshAddresses()).toMatchObject({ failed: 1, refreshed: 1 });
  expect((await find("address-a")).latitude).toBeNull();
  expect((await find("address-b")).latitude).toBe(SAMPLE_PLACES[0].latitude);
});

it("keeps the text of a place Google no longer lists", async () => {
  await makeChurch("a", {
    ...at,
    googlePlaceId: "ga",
    lookedUpAt: daysAgo(21),
  });
  lookUp.mockResolvedValue(null);
  expect(await refreshAddresses()).toMatchObject({ gone: 1 });
  expect(await find("address-a")).toMatchObject({
    street: "a Main St",
    googlePlaceId: null,
    latitude: null,
  });
});
