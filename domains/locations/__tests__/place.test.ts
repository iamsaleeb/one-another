import { addressChoice, addressOf, mapsUrl, placeLabel } from "../lib/place";
import { formatDistance, roughly } from "../lib/near";
import { nearQuerySchema } from "../validations/near";

const address = (id: string) => ({
  id,
  street: `${id} Main St`,
  suburb: null,
  city: "Sydney",
  state: "NSW",
  postcode: "2000",
  googlePlaceId: null,
});
const church = { address: address("1") };

describe("addressOf", () => {
  it("is the church's address when held there", () => {
    expect(addressOf({ atChurch: true, address: null, church })?.id).toBe("1");
  });

  it("is its own address when held elsewhere", () => {
    const own = { atChurch: false, address: address("2"), church };
    expect(addressOf(own)?.id).toBe("2");
  });

  it("never falls back to the church for one held elsewhere", () => {
    expect(addressOf({ atChurch: false, address: null, church })).toBeNull();
  });
});

describe("placeLabel", () => {
  it("puts the details before the address", () => {
    const placed = { atChurch: true, address: null, church };
    expect(placeLabel({ ...placed, location: "Main Hall" })).toBe(
      "Main Hall · 1 Main St, Sydney, NSW 2000"
    );
    expect(placeLabel({ ...placed, location: null })).toBe(
      "1 Main St, Sydney, NSW 2000"
    );
    expect(
      placeLabel({ atChurch: false, address: null, church, location: null })
    ).toBe("");
  });
});

it("links to the exact place when Google's id is known", () => {
  const url = new URL(mapsUrl({ ...address("1"), googlePlaceId: "place-1" }));
  expect(url.searchParams.get("query")).toBe("1 Main St, Sydney, NSW 2000");
  expect(url.searchParams.get("query_place_id")).toBe("place-1");
  expect(mapsUrl(address("1"))).not.toContain("query_place_id");
});

it("gives a form the address's id and label", () => {
  expect(addressChoice(null)).toBeNull();
  expect(addressChoice(address("1"))).toEqual({
    id: "1",
    label: "1 Main St, Sydney, NSW 2000",
  });
});

describe("near", () => {
  it("rounds a position to about a kilometre", () => {
    const exact = { latitude: -33.873212, longitude: 151.206141 };
    const rough = { latitude: -33.87, longitude: 151.21 };
    expect(roughly(exact)).toEqual(rough);
    // Again on the server, whatever the browser sent.
    expect(nearQuerySchema.parse({ origin: exact, radius: 10 }).origin).toEqual(
      rough
    );
  });

  it("refuses positions off the map", () => {
    const origin = { latitude: 91, longitude: 0 };
    expect(nearQuerySchema.safeParse({ origin, radius: 10 }).success).toBe(
      false
    );
  });

  it("shows whole kilometres", () => {
    expect(formatDistance(300)).toBe("< 1 km");
    expect(formatDistance(12_400)).toBe("12 km");
  });
});
