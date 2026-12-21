import "server-only";
import type { Db } from "@/lib/db";
import {
  ADDRESS_REQUIRED,
  CHURCH_HAS_NO_ADDRESS,
  type AddressChoice,
} from "../lib/place";
import { addressExists } from "./addresses";

interface Place {
  atChurch: boolean;
  addressId: string | null;
}

// Turns a form's place into columns. A save that says nothing about the place
// keeps the one it `was`. `complete` is for what is, or is about to be,
// public: it must have an address. Something public that was already at its
// Church may stay there even if the Church has no address, so it can still be
// edited.
export async function checkPlace(
  db: Db,
  input: { atChurch?: boolean; address?: AddressChoice | null },
  churchId: string,
  { complete, was }: { complete: boolean; was?: Place & { isDraft?: boolean } }
): Promise<Place | { fieldErrors: Record<string, string[]> }> {
  const atChurch = input.atChurch ?? was?.atChurch ?? true;
  const ownId =
    input.atChurch === undefined && was ? was.addressId : input.address?.id;
  const addressId = atChurch ? null : (ownId ?? null);

  if (addressId ? !(await addressExists(db, addressId)) : complete && !atChurch)
    return { fieldErrors: { address: [ADDRESS_REQUIRED] } };
  if (complete && atChurch && !(was?.atChurch && !was.isDraft)) {
    const church = await db.church.findUnique({
      where: { id: churchId },
      select: { addressId: true },
    });
    if (!church?.addressId)
      return { fieldErrors: { address: [CHURCH_HAS_NO_ADDRESS] } };
  }
  return { atChurch, addressId };
}
