import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db";
import type { GrantRole } from "@prisma/client";
import { resourceIdOf } from "./roles";

// One role the user holds. The role says which kind of resource the id names.
export interface HeldGrant {
  role: GrantRole;
  resourceId: string;
}

export interface Grants {
  isPlatformAdmin: boolean;
  held: HeldGrant[];
}

// Every Grant a user holds, loaded fresh per request (see ADR 0001).
export const loadGrants = cache(async (userId: string): Promise<Grants> => {
  const [platformRole, rows] = await Promise.all([
    prisma.platformRoleAssignment.findFirst({
      where: { userId, role: "PLATFORM_ADMIN" },
      select: { role: true },
    }),
    prisma.grant.findMany({
      where: { userId },
      select: {
        role: true,
        churchId: true,
        organiserId: true,
        seriesId: true,
        eventId: true,
      },
    }),
  ]);
  return {
    isPlatformAdmin: !!platformRole,
    held: rows.map((row) => ({
      role: row.role,
      resourceId: resourceIdOf(row),
    })),
  };
});
