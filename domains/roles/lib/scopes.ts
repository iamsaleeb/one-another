import "server-only";
import { accessibleBy } from "@casl/prisma";
import { prisma } from "@/lib/db";
import type { AppAbility } from "./ability";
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

// Where a new Event or Series could be hosted: each Church the user may place
// one in, whether they may host it as the Church itself, and the Church's
// Organisers they may host it under (see Organiser in GLOSSARY.md). A Church
// appears when either is true, so someone with only an Organiser Grant still
// finds its Church.
export interface HostTarget {
  id: string;
  name: string;
  hostsDirectly: boolean;
  organisers: Array<{ id: string; name: string }>;
}

export async function getHostTargets(
  action: "create_event" | "create_series",
  ability?: AppAbility
): Promise<HostTarget[]> {
  const resolved = ability ?? (await getAbility());
  const [direct, organisers] = await Promise.all([
    prisma.church.findMany({
      where: accessibleBy(resolved, action).ofType("Church"),
      select: { id: true, name: true },
    }),
    prisma.organiser.findMany({
      where: accessibleBy(resolved, action).ofType("Organiser"),
      select: { id: true, name: true, churchId: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const directIds = new Set(direct.map((c) => c.id));
  const onlyThroughOrganisers = [
    ...new Set(organisers.map((o) => o.churchId)),
  ].filter((id) => !directIds.has(id));
  const others = onlyThroughOrganisers.length
    ? await prisma.church.findMany({
        where: { id: { in: onlyThroughOrganisers } },
        select: { id: true, name: true },
      })
    : [];

  return [...direct, ...others]
    .map((church) => ({
      id: church.id,
      name: church.name,
      hostsDirectly: directIds.has(church.id),
      organisers: organisers
        .filter((o) => o.churchId === church.id)
        .map(({ id, name }) => ({ id, name })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
