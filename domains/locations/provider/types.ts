import type { AddressParts } from "@/lib/address";
import type { Point } from "../lib/near";

// The address service, kept this small so it can be swapped. Everything else
// in the app deals in Address rows.
export interface AddressProvider {
  // Addresses matching what has been typed so far. `session` groups one
  // search and the look-up that ends it, which is how Google bills them.
  suggest(text: string, session: string): Promise<Suggestion[]>;
  // Null when the place no longer exists.
  lookUp(placeId: string, session?: string): Promise<FoundAddress | null>;
}

export interface Suggestion {
  placeId: string;
  main: string;
  secondary: string;
}

export interface FoundAddress extends AddressParts, Point {
  googlePlaceId: string;
  // False for somewhere too broad to meet at, such as a whole suburb.
  precise: boolean;
}

// The day's free allowance is used up, or the service can't be reached.
export class AddressProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "limit" | "unavailable"
  ) {
    super(message);
    this.name = "AddressProviderError";
  }
}
