import "server-only";

import { accessibleBy } from "@casl/prisma";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { getAbility } from "@/domains/roles/lib/get-ability";

// The Organisers a user belongs to, or may run as a Church admin of their
// Church. Not cached across requests: the result depends on the user's
// current Grants.
function mine(userId: string, ability: AppAbility): Prisma.OrganiserWhereInput {
  const member: Prisma.OrganiserWhereInput = {
    memberships: { some: { userId } },
  };
  // With no rule, accessibleBy gives `{ OR: [] }`, which Prisma renders
  // inside this OR as `1=0 AND ...` and so drops the membership branch.
  if (!ability.can("update", "Organiser")) return member;
  return {
    OR: [accessibleBy(ability, "update").ofType("Organiser"), member],
  };
}

export async function getMyOrganisers(userId: string, ability?: AppAbility) {
  const resolved = ability ?? (await getAbility());
  return prisma.organiser.findMany({
    where: mine(userId, resolved),
    select: {
      id: true,
      name: true,
      photoUrl: true,
      church: { select: { name: true } },
    },
    orderBy: [{ church: { name: "asc" } }, { name: "asc" }],
  });
}

export type MyOrganisers = Awaited<ReturnType<typeof getMyOrganisers>>;

export async function countMyOrganisers(
  userId: string,
  ability?: AppAbility
): Promise<number> {
  const resolved = ability ?? (await getAbility());
  return prisma.organiser.count({ where: mine(userId, resolved) });
}
