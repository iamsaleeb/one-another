/** @jest-environment node */
import { googleProvider, toAddress } from "../provider/google";
import { AddressProviderError } from "../provider/types";

const part = (type: string, longText: string, shortText = longText) => ({
  types: [type],
  longText,
  shortText,
});

const churchSt = {
  id: "place-1",
  location: { latitude: -33.8163, longitude: 151.0034 },
  types: ["street_address"],
  addressComponents: [
    part("subpremise", "2"),
    part("street_number", "182"),
    part("route", "Church Street", "Church St"),
    part("locality", "Parramatta"),
    part("administrative_area_level_1", "New South Wales", "NSW"),
    part("postal_code", "2150"),
  ],
};

const reply = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const mockFetch = jest.fn();
beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch;
});

describe("toAddress", () => {
  it("splits an Australian address into its parts", () => {
    expect(toAddress(churchSt)).toEqual({
      googlePlaceId: "place-1",
      street: "2/182 Church Street",
      suburb: null,
      city: "Parramatta",
      state: "NSW",
      postcode: "2150",
      latitude: -33.8163,
      longitude: 151.0034,
      precise: true,
    });
  });

  it("marks a whole suburb as too broad", () => {
    const suburb = {
      ...churchSt,
      types: ["locality", "political"],
      addressComponents: [part("locality", "Parramatta")],
    };
    expect(toAddress(suburb)).toMatchObject({ precise: false });
  });

  it("marks a whole street as too broad, which is what an unknown number gives", () => {
    const street = {
      ...churchSt,
      types: ["route"],
      addressComponents: [
        part("route", "Northbourne Avenue"),
        part("locality", "Canberra"),
      ],
    };
    expect(toAddress(street)).toMatchObject({ precise: false });
  });

  it("accepts a park, which has no street", () => {
    const park = {
      ...churchSt,
      types: ["park", "point_of_interest"],
      addressComponents: [part("locality", "Centennial Park")],
    };
    expect(toAddress(park)).toMatchObject({ street: "", precise: true });
  });

  it("keeps the one-line address of somewhere with no street or town", () => {
    const camp = {
      ...churchSt,
      types: ["campground", "establishment"],
      addressComponents: [],
      formattedAddress: "Bay Track NSW 2481, Australia",
    };
    expect(toAddress(camp)).toMatchObject({
      street: "Bay Track NSW 2481",
      city: "",
      precise: true,
    });
    // With nothing to show, it can't be chosen.
    expect(toAddress({ ...camp, formattedAddress: undefined })).toMatchObject({
      precise: false,
    });
  });

  it("is nothing without coordinates", () => {
    expect(toAddress({ ...churchSt, location: undefined })).toBeNull();
  });
});

describe("googleProvider", () => {
  const google = googleProvider("test-key");

  it("suggests addresses in Australia, within one session", async () => {
    mockFetch.mockResolvedValue(
      reply({
        suggestions: [
          {
            placePrediction: {
              placeId: "place-1",
              structuredFormat: {
                mainText: { text: "182 Church St" },
                secondaryText: { text: "Parramatta NSW" },
              },
            },
          },
          {},
        ],
      })
    );
    expect(await google.suggest("182 chu", "session-1")).toEqual([
      {
        placeId: "place-1",
        main: "182 Church St",
        secondary: "Parramatta NSW",
      },
    ]);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://places.googleapis.com/v1/places:autocomplete");
    expect(JSON.parse(init.body)).toEqual({
      input: "182 chu",
      sessionToken: "session-1",
      includedRegionCodes: ["au"],
    });
    // The key never goes in the address, where it would be logged.
    expect(url).not.toContain("test-key");
    expect(init.headers["X-Goog-Api-Key"]).toBe("test-key");
  });

  it("suggests nothing when Google finds nothing", async () => {
    mockFetch.mockResolvedValue(reply({}));
    expect(await google.suggest("zzz", "session-1")).toEqual([]);
  });

  it("asks only for fields in the cheapest look-up tier", async () => {
    mockFetch.mockResolvedValue(reply(churchSt));
    await google.lookUp("place-1", "session-1");
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe(
      "https://places.googleapis.com/v1/places/place-1?sessionToken=session-1"
    );
    expect(init.headers["X-Goog-FieldMask"].split(",").sort()).toEqual([
      "addressComponents",
      "formattedAddress",
      "id",
      "location",
      "types",
    ]);
  });

  it("finds nothing for a place that has gone", async () => {
    mockFetch.mockResolvedValue(reply({}, 404));
    expect(await google.lookUp("old")).toBeNull();
  });

  it.each([
    [429, "limit"],
    [403, "unavailable"],
    [500, "unavailable"],
  ])("reports a %s as %s", async (status, kind) => {
    mockFetch.mockResolvedValue(reply({}, status));
    const error = await google.lookUp("place-1").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AddressProviderError);
    expect(error).toMatchObject({ kind });
  });

  it("reports an answer that stops partway as unavailable", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new DOMException("timed out", "TimeoutError")),
    });
    await expect(google.lookUp("place-1")).rejects.toMatchObject({
      kind: "unavailable",
    });
  });

  it("reports a failed connection as unavailable", async () => {
    mockFetch.mockRejectedValue(new TypeError("fetch failed"));
    await expect(google.suggest("abc", "session-1")).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});
