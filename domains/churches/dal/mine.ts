import "server-only";

import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";

// The Churches whose people the user may choose. Not cached across requests:
// the result depends on the user's current Grants.
export async function getMyChurches(ability: AppAbility) {
  return prisma.church.findMany({
    where: accessibleBy(ability, "manage_people").ofType("Church"),
    select: {
      id: true,
      name: true,
      photoUrl: true,
      address: { select: { suburb: true, city: true } },
    },
    orderBy: { name: "asc" },
  });
}
