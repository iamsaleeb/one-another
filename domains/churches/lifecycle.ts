import "server-only";

import { updateTag } from "next/cache";
import { prisma } from "@/lib/db";
import {
  missingOrForbidden,
  resolveWrite,
  scopedTo,
  type WriteOptions,
} from "@/domains/roles/lib/scoped-writes";
import {
  addressExists,
  churchAddressTag,
} from "@/domains/locations/dal/addresses";
import { ADDRESS_REQUIRED } from "@/domains/locations/lib/place";
import { churchMoving, type LifecycleError } from "@/domains/events/lifecycle";

// Changes to a Church, and what must follow from them.

// A Church moves, or gets its first address. Events and Series held at the
// Church move with it, except Events that are over: they stay where they were.
export async function saveChurchAddress(
  churchId: string,
  addressId: string,
  opts?: WriteOptions
): Promise<LifecycleError | Record<string, never>> {
  const { ability } = await resolveWrite(opts);

  const result = await prisma.$transaction(
    async (tx): Promise<LifecycleError | { moved: boolean }> => {
      // Held throughout, so two moves at once can't record the wrong address.
      await tx.$queryRaw`SELECT 1 FROM churches WHERE id = ${churchId} FOR UPDATE`;
      const church = await tx.church.findFirst({
        where: scopedTo(ability, "update", "Church", churchId),
        select: { addressId: true },
      });
      if (!church)
        return missingOrForbidden(
          await tx.church.count({ where: { id: churchId } }),
          "Church"
        );
      if (!(await addressExists(tx, addressId)))
        return { fieldErrors: { address: [ADDRESS_REQUIRED] } };
      if (church.addressId === addressId) return { moved: false };

      await churchMoving(tx, churchId, church.addressId);
      await tx.church.update({
        where: scopedTo(ability, "update", "Church", churchId),
        data: { addressId },
      });
      return { moved: true };
    }
  );
  if (!("moved" in result)) return result;

  if (result.moved)
    ["churches", "series", churchAddressTag(churchId)].forEach((tag) =>
      updateTag(tag)
    );
  return {};
}
