import { z } from "zod";
import { formatFullAddress, type AddressParts } from "@/lib/address";

// Where an Event or Series is held (see Address in GLOSSARY.md). Safe to
// import from client components.

// An address picked from the search. Only its id is trusted: the label is
// what the form shows, and is never saved.
export const addressChoiceSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().max(500),
});
export type AddressChoice = z.infer<typeof addressChoiceSchema>;

export const ADDRESS_REQUIRED = "Choose an address from the list";
export const CHURCH_HAS_NO_ADDRESS =
  "This church has no address yet. Choose another address, or ask a church admin to add one.";

// The place fields of a form. Left out altogether, a save keeps the place it
// had.
export const placeFields = {
  atChurch: z.boolean().optional(),
  address: addressChoiceSchema.nullable().optional(),
};

// "Somewhere else" needs an address before it can be public.
export function requireAddress(
  place: { atChurch?: boolean; address?: AddressChoice | null },
  ctx: z.RefinementCtx
) {
  if (place.atChurch === false && !place.address)
    ctx.addIssue({
      code: "custom",
      path: ["address"],
      message: ADDRESS_REQUIRED,
    });
}

export interface StoredAddress extends AddressParts {
  id: string;
  googlePlaceId: string | null;
}

export interface Placed {
  atChurch: boolean;
  address: StoredAddress | null;
  church: { address: StoredAddress | null } | null;
}

// The address something is held at, if it has one: its Church's, or its own.
export function addressOf(placed: Placed): StoredAddress | null {
  return placed.atChurch ? (placed.church?.address ?? null) : placed.address;
}

export function addressChoice(
  address: StoredAddress | null
): AddressChoice | null {
  return address ? { id: address.id, label: formatFullAddress(address) } : null;
}

// One line for a list: "Main Hall · 12 Main St, Parramatta, NSW 2150".
export function placeLabel(placed: Placed & { location: string | null }) {
  const address = addressOf(placed);
  return [placed.location, address && formatFullAddress(address)]
    .filter(Boolean)
    .join(" · ");
}

// Opens the address in Google Maps: the app itself shows no map.
export function mapsUrl(address: Omit<StoredAddress, "id">): string {
  const params = new URLSearchParams({
    api: "1",
    query: formatFullAddress(address),
  });
  if (address.googlePlaceId)
    params.set("query_place_id", address.googlePlaceId);
  return `https://www.google.com/maps/search/?${params}`;
}
