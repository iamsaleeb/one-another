import "server-only";
import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import { ADDRESS_SELECT } from "@/domains/locations/dal/addresses";
import type { AppAbility } from "./ability";
import type { HostTarget } from "./host-target";

export type { HostTarget, OrganiserRef } from "./host-target";
import { getAbility } from "./get-ability";

// "Where can I act": the Churches this user may place a new Event or Series
// in, or manage the members of, filtered by the database from the same rules
// the writes enforce.
export async function getChurchTargets(
  action: "create_event" | "create_series" | "manage_members",
  ability?: AppAbility
): Promise<Array<{ id: string; name: string }>> {
  const resolved = ability ?? (await getAbility());
  return prisma.church.findMany({
    where: accessibleBy(resolved, action).ofType("Church"),
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

const CHURCH_TARGET = {
  id: true,
  name: true,
  address: { select: ADDRESS_SELECT },
} as const;

// Where a new Event or Series could be hosted (see HostTarget). A Church
// appears when the user may host as it or under one of its Organisers, so
// someone with only an Organiser Grant still finds its Church.
export async function getHostTargets(
  action: "create_event" | "create_series",
  ability?: AppAbility
): Promise<HostTarget[]> {
  const resolved = ability ?? (await getAbility());
  const [direct, organisers] = await Promise.all([
    prisma.church.findMany({
      where: accessibleBy(resolved, action).ofType("Church"),
      select: CHURCH_TARGET,
    }),
    prisma.organiser.findMany({
      where: accessibleBy(resolved, action).ofType("Organiser"),
      select: { id: true, name: true, churchId: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const directIds = new Set(direct.map((c) => c.id));
  // Organiser Grants give rules on one Organiser by id; Church Grants reach
  // Organisers by churchId.
  const mine = new Set(
    resolved.rulesFor(action, "Organiser").flatMap((r) => {
      const id = (r.conditions as { id?: unknown } | undefined)?.id;
      return !r.inverted && typeof id === "string" ? [id] : [];
    })
  );
  const onlyThroughOrganisers = [
    ...new Set(organisers.map((o) => o.churchId)),
  ].filter((id) => !directIds.has(id));
  const others = onlyThroughOrganisers.length
    ? await prisma.church.findMany({
        where: { id: { in: onlyThroughOrganisers } },
        select: CHURCH_TARGET,
      })
    : [];

  return [...direct, ...others]
    .map((church) => ({
      id: church.id,
      name: church.name,
      address: church.address,
      hostsDirectly: directIds.has(church.id),
      organisers: organisers
        .filter((o) => o.churchId === church.id)
        .map(({ id, name }) => ({ id, name, mine: mine.has(id) })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
