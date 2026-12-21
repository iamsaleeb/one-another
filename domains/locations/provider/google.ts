import { ADDRESS_COUNTRIES } from "../config";
import {
  AddressProviderError,
  type AddressProvider,
  type FoundAddress,
  type Suggestion,
} from "./types";

// Google Places API (New). The key stays on the server.
//
// TODO: this runs inside Google's free monthly allowance, with a hard daily
// limit set on the Google project so it can never cost anything. Before the
// app outgrows that, set up a real billing account or credits for One
// Another, or move to another address service (see ADR 0004).

const BASE = "https://places.googleapis.com/v1";
const TIMEOUT_MS = 5_000;

// Asking for more fields than these moves look-ups to a dearer price tier.
const LOOK_UP_FIELDS = "id,location,types,addressComponents,formattedAddress";
const SUGGEST_FIELDS =
  "suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat";

interface Component {
  longText?: string;
  shortText?: string;
  types?: string[];
}

interface GooglePlace {
  id: string;
  location?: { latitude: number; longitude: number };
  types?: string[];
  addressComponents?: Component[];
  formattedAddress?: string;
}

interface GoogleSuggestions {
  suggestions?: Array<{
    placePrediction?: {
      placeId: string;
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }>;
}

// Australian addresses have a suburb where others have a city, so Google's
// "locality" is stored as the city and a suburb only when there is also one.
export function toAddress(place: GooglePlace): FoundAddress | null {
  if (!place.location) return null;
  const part = (type: string, form: "longText" | "shortText" = "longText") =>
    place.addressComponents?.find((c) => c.types?.includes(type))?.[form] ??
    null;

  const unit = part("subpremise");
  const number = part("street_number");
  const numbered = [unit, number].filter(Boolean).join("/");
  const street =
    [numbered, part("route")].filter(Boolean).join(" ") || part("premise");
  const city =
    part("locality") ??
    part("postal_town") ??
    part("administrative_area_level_2") ??
    "";
  // Somewhere remote may have neither, so its address is kept as one line.
  const fallback = city
    ? ""
    : (place.formattedAddress ?? "").replace(/, Australia$/, "");

  return {
    googlePlaceId: place.id,
    street: street || fallback,
    suburb: part("sublocality"),
    city,
    state: part("administrative_area_level_1", "shortText"),
    postcode: part("postal_code"),
    latitude: place.location.latitude,
    longitude: place.location.longitude,
    precise:
      // For a number it doesn't know, Google answers with the whole street.
      (!!street && !place.types?.includes("route")) ||
      // A park or a campsite may have no street.
      (!!(city || fallback) &&
        !!place.types?.some(
          (t) => t === "establishment" || t === "point_of_interest"
        )),
  };
}

export function googleProvider(key: string): AddressProvider {
  async function call<T>(
    path: string,
    fields: string,
    init?: RequestInit
  ): Promise<T | null> {
    const unreachable = () =>
      new AddressProviderError("Google can't be reached", "unavailable");
    let response: Response;
    try {
      response = await fetch(`${BASE}/${path}`, {
        ...init,
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": fields,
        },
      });
    } catch {
      throw unreachable();
    }
    if (response.status === 404) return null;
    if (!response.ok)
      // Never the body or the request: they can hold what the user typed.
      throw new AddressProviderError(
        `Google answered ${response.status}`,
        response.status === 429 ? "limit" : "unavailable"
      );
    try {
      return (await response.json()) as T;
    } catch {
      // The time ran out, or the connection dropped, partway through.
      throw unreachable();
    }
  }

  return {
    async suggest(text, session) {
      const found = await call<GoogleSuggestions>(
        "places:autocomplete",
        SUGGEST_FIELDS,
        {
          method: "POST",
          body: JSON.stringify({
            input: text,
            sessionToken: session,
            ...(ADDRESS_COUNTRIES.length > 0 && {
              includedRegionCodes: ADDRESS_COUNTRIES,
            }),
          }),
        }
      );
      return (found?.suggestions ?? []).flatMap(
        ({ placePrediction: p }): Suggestion[] =>
          p
            ? [
                {
                  placeId: p.placeId,
                  main: p.structuredFormat?.mainText?.text ?? "",
                  secondary: p.structuredFormat?.secondaryText?.text ?? "",
                },
              ]
            : []
      );
    },

    async lookUp(placeId, session) {
      const query = session
        ? `?sessionToken=${encodeURIComponent(session)}`
        : "";
      const place = await call<GooglePlace>(
        `places/${encodeURIComponent(placeId)}${query}`,
        LOOK_UP_FIELDS
      );
      return place && toAddress(place);
    },
  };
}
