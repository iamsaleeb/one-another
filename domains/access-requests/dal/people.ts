import "server-only";

import type { GrantRole } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  rank,
  resourceColumn,
  type AccessResource,
} from "@/domains/roles/lib/roles";

// Someone holding a role on one resource, however they came by it.
export interface Person {
  userId: string;
  name: string | null;
  image: string | null;
  role: GrantRole;
  // The approved Access request that gave them this very role, if one did.
  requestId: string | null;
}

// Everyone with a Grant on the resource itself, highest role first. Those who
// reach it from above (a Church's Admins, a Series' people) are not on it.
// Not cached: it must show a role the moment it is given or taken.
export async function getPeople(resource: AccessResource): Promise<Person[]> {
  const on = resourceColumn(resource);
  const grants = await prisma.grant.findMany({
    where: on,
    select: {
      role: true,
      user: {
        select: {
          id: true,
          name: true,
          image: true,
          // At most one: a user has one request per resource.
          accessRequests: {
            where: { ...on, status: "APPROVED" },
            select: { id: true, grantedRole: true },
          },
        },
      },
    },
    orderBy: { user: { name: "asc" } },
  });
  return grants
    .map(({ role, user }) => ({
      userId: user.id,
      name: user.name,
      image: user.image,
      role,
      requestId:
        user.accessRequests.find((r) => r.grantedRole === role)?.id ?? null,
    }))
    .sort((a, b) => rank(resource.type, b.role) - rank(resource.type, a.role));
}
