import "server-only";
import { prisma, type Db } from "@/lib/db";
import type { StoredAddress } from "../lib/place";
import type { FoundAddress } from "../provider/types";

export const ADDRESS_SELECT = {
  id: true,
  street: true,
  suburb: true,
  city: true,
  state: true,
  postcode: true,
  googlePlaceId: true,
} as const;

// Goes stale with the Church's address, which everything held there shows.
export const churchAddressTag = (churchId: string) =>
  `church-address-${churchId}`;

const columns = ({ precise: _, ...found }: FoundAddress) => ({
  ...found,
  lookedUpAt: new Date(),
});

// One row per place, however many times it is picked, so it is looked up
// once for everything held there.
export async function saveFoundAddress(
  found: FoundAddress
): Promise<StoredAddress> {
  const data = columns(found);
  return prisma.address.upsert({
    where: { googlePlaceId: found.googlePlaceId },
    create: data,
    update: data,
    select: ADDRESS_SELECT,
  });
}

export async function refreshAddress(id: string, found: FoundAddress) {
  // Google may answer with a newer id for the place; the stored one still
  // finds it, and another row may already have the newer one.
  const { googlePlaceId: _, ...data } = columns(found);
  await prisma.address.update({ where: { id }, data });
}

export async function addressExists(db: Db, id: string): Promise<boolean> {
  return (await db.address.count({ where: { id } })) > 0;
}
