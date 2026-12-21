import type { AddressProvider, FoundAddress } from "./types";

// A handful of real public addresses, so the app can be developed and tested
// without a Google key or any requests. Never used in production.
const place = (
  id: string,
  street: string,
  city: string,
  state: string,
  postcode: string,
  latitude: number,
  longitude: number
): FoundAddress => ({
  googlePlaceId: `sample-${id}`,
  street,
  suburb: null,
  city,
  state,
  postcode,
  latitude,
  longitude,
  precise: true,
});

export const SAMPLE_PLACES: FoundAddress[] = [
  place(
    "town-hall",
    "483 George St",
    "Sydney",
    "NSW",
    "2000",
    -33.8732,
    151.2061
  ),
  place(
    "parramatta",
    "182 Church St",
    "Parramatta",
    "NSW",
    "2150",
    -33.8163,
    151.0034
  ),
  place("penrith", "601 High St", "Penrith", "NSW", "2750", -33.7517, 150.6877),
  place(
    "newcastle",
    "290 King St",
    "Newcastle",
    "NSW",
    "2300",
    -32.9272,
    151.7708
  ),
  place(
    "wollongong",
    "41 Burelli St",
    "Wollongong",
    "NSW",
    "2500",
    -34.4264,
    150.8986
  ),
  place(
    "melbourne",
    "90 Swanston St",
    "Melbourne",
    "VIC",
    "3000",
    -37.8151,
    144.9668
  ),
];

export const sampleProvider: AddressProvider = {
  async suggest(text) {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return SAMPLE_PLACES.filter((p) => {
      const all = `${p.street} ${p.city} ${p.state} ${p.postcode}`;
      return words.every((w) => all.toLowerCase().includes(w));
    }).map((p) => ({
      placeId: p.googlePlaceId,
      main: p.street,
      secondary: `${p.city} ${p.state}, Australia`,
    }));
  },
  async lookUp(placeId) {
    return SAMPLE_PLACES.find((p) => p.googlePlaceId === placeId) ?? null;
  },
};
