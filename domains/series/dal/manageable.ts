import "server-only";

import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { ADDRESS_SELECT } from "@/domains/locations/dal/addresses";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";

// Series the user may edit. Not cached across requests: the result depends on
// the user's current Grants.
function manageable(ability: AppAbility) {
  return accessibleBy(ability, "update").ofType("Series");
}

export async function getManageableSeries(ability: AppAbility) {
  return prisma.series.findMany({
    where: manageable(ability),
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { events: { where: upcomingPublicEvents() } } },
      createdBy: { select: { name: true } },
      address: { select: ADDRESS_SELECT },
      church: { select: { address: { select: ADDRESS_SELECT } } },
    },
  });
}

export type ManageableSeries = Awaited<ReturnType<typeof getManageableSeries>>;

// How many Series the user may edit: the length of the list above.
export async function countManageableSeries(
  ability: AppAbility
): Promise<number> {
  return prisma.series.count({ where: manageable(ability) });
}
