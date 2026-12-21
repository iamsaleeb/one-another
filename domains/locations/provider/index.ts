import "server-only";
import { googleProvider } from "./google";
import { sampleProvider } from "./sample";
import { AddressProviderError, type AddressProvider } from "./types";

export function addressProvider(): AddressProvider {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (key) return googleProvider(key);
  if (process.env.NODE_ENV !== "production") return sampleProvider;
  throw new AddressProviderError(
    "GOOGLE_PLACES_API_KEY is not set",
    "unavailable"
  );
}
