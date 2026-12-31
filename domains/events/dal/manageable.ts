import "server-only";
import { EVENT_CARD_INCLUDE } from "@/domains/events/lib/card-include";

import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import type { AppAbility } from "@/domains/roles/lib/ability";
import { getAbility } from "@/domains/roles/lib/get-ability";
import { pageArgs, toPage, type Page } from "@/domains/events/lib/page";
import { notHappened } from "@/domains/events/lib/timing";
import { notRemoved } from "@/domains/events/lib/visibility";

// Events the user holds a role on, at any level of the role cascade, that have
// not happened: a happened Event is read-only (see GLOSSARY: Happened). Every
// Event role, a Helper's included, may see who is coming, so that is the test.
// A removed one can't be worked on, so it is left out; its runners are told.
function manageable(ability: AppAbility) {
  return {
    AND: [
      accessibleBy(ability, "view_attendees").ofType("Event"),
      notHappened(),
      notRemoved,
    ],
  };
}

// Not cached across requests: the result depends on the user's current Grants.
export async function getManageableEventsPaged(
  cursor: string | null,
  ability?: AppAbility
): Promise<Page> {
  const resolved = ability ?? (await getAbility());
  const rows = await prisma.event.findMany({
    where: manageable(resolved),
    orderBy: [{ datetime: { sort: "asc", nulls: "last" } }, { id: "asc" }],
    ...pageArgs(cursor),
    include: {
      ...EVENT_CARD_INCLUDE,
      createdBy: { select: { name: true } },
    },
  });
  return toPage(rows);
}

// How many Events the user works on: the length of the full list above.
export async function countManageableEvents(
  ability: AppAbility
): Promise<number> {
  return prisma.event.count({ where: manageable(ability) });
}
