"use server";

import { z } from "zod";
import { getAbility, hasAnyGrant } from "@/domains/roles";
import { formatFullAddress } from "@/lib/address";
import { MIN_SEARCH_TEXT } from "../config";
import type { AddressChoice } from "../lib/place";
import { addressProvider } from "../provider";
import { AddressProviderError, type Suggestion } from "../provider/types";
import { saveFoundAddress } from "../dal/addresses";

const session = z.string().regex(/^[\w-]{8,36}$/);
const suggestSchema = z.object({
  text: z.string().trim().min(MIN_SEARCH_TEXT).max(200),
  session,
});
const chooseSchema = z.object({
  placeId: z.string().min(1).max(500),
  session,
});

const LIMIT =
  "Address search has reached its limit for today. Please try again tomorrow.";
const UNAVAILABLE = "Address search isn't working right now. Please try again.";
const TOO_BROAD =
  "That's a whole street or suburb. Choose one with a street number, or a place by name.";
const GONE = "That address couldn't be found. Please choose another.";

function problem(err: unknown): { error: string } {
  if (!(err instanceof AddressProviderError)) throw err;
  console.error(`Address search: ${err.message}`);
  return { error: err.kind === "limit" ? LIMIT : UNAVAILABLE };
}

// The daily allowance is shared, so only those who could save an address may
// search for one.
async function maySearch(): Promise<boolean> {
  return hasAnyGrant(await getAbility());
}

export async function suggestAddressesAction(
  input: z.input<typeof suggestSchema>
): Promise<{ suggestions: Suggestion[] } | { error: string }> {
  if (!(await maySearch())) return { error: "Unauthorised." };
  const parsed = suggestSchema.safeParse(input);
  if (!parsed.success) return { suggestions: [] };
  try {
    return {
      suggestions: await addressProvider().suggest(
        parsed.data.text,
        parsed.data.session
      ),
    };
  } catch (err) {
    return problem(err);
  }
}

// Looks up the chosen suggestion and keeps it, so a form carries only the id
// of an address the server found itself.
export async function chooseAddressAction(
  input: z.input<typeof chooseSchema>
): Promise<{ address: AddressChoice } | { error: string }> {
  if (!(await maySearch())) return { error: "Unauthorised." };
  const parsed = chooseSchema.safeParse(input);
  if (!parsed.success) return { error: GONE };
  try {
    const found = await addressProvider().lookUp(
      parsed.data.placeId,
      parsed.data.session
    );
    if (!found) return { error: GONE };
    if (!found.precise) return { error: TOO_BROAD };
    const saved = await saveFoundAddress(found);
    return { address: { id: saved.id, label: formatFullAddress(saved) } };
  } catch (err) {
    return problem(err);
  }
}
