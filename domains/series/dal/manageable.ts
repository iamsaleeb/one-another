import "server-only";

import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { upcomingPublicEvents } from "@/domains/events/lib/visibility";
import { notRemovedSeries } from "@/domains/series/lib/visibility";

// Series the user holds a role on: every Series role, a Helper's included, may
// see who is coming. Not cached across requests: the result depends on the
// user's current Grants.
function manageable(ability: AppAbility) {
  return {
    AND: [
      accessibleBy(ability, "view_attendees").ofType("Series"),
      notRemovedSeries,
    ],
  };
}

export async function getManageableSeries(ability: AppAbility) {
  return prisma.series.findMany({
    where: manageable(ability),
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { events: { where: upcomingPublicEvents() } } },
      createdBy: { select: { name: true } },
    },
  });
}

export type ManageableSeries = Awaited<ReturnType<typeof getManageableSeries>>;

// How many Series the user works on: the length of the list above.
export async function countManageableSeries(
  ability: AppAbility
): Promise<number> {
  return prisma.series.count({ where: manageable(ability) });
}
