import type { GrantRole, ResourceType } from "@prisma/client";

// The roles each kind of resource has. To add a role: add it to GrantRole in
// the schema, to its level in ROLES, and to ROLE_RULES in ability.ts; the
// types and roles.test.ts catch a missed step. See docs/adr/0004.

// A role's name starts with the ResourceType it is for.
export type RoleOn<T extends ResourceType> = Extract<
  GrantRole,
  `${T}_${string}`
>;

// One resource a Grant or an Access request is on.
export interface AccessResource {
  type: ResourceType;
  id: string;
}

// Each resource's roles, lowest first.
export const ROLES: { [T in ResourceType]: ReadonlyArray<RoleOn<T>> } = {
  CHURCH: ["CHURCH_EVENT_CREATOR", "CHURCH_EVENT_MANAGER", "CHURCH_ADMIN"],
  ORGANISER: ["ORGANISER_EVENT_CREATOR", "ORGANISER_MANAGER"],
  SERIES: ["SERIES_SESSION_CREATOR", "SERIES_MANAGER"],
  EVENT: ["EVENT_EDITOR", "EVENT_MANAGER"],
};

// How high the role is on that kind of resource; -1 when it is not one of its
// roles.
export function rank(type: ResourceType, role: GrantRole): number {
  return (ROLES[type] as readonly GrantRole[]).indexOf(role);
}

// The role an Access request asks for.
export const REQUESTED_ROLE = {
  CHURCH: "CHURCH_EVENT_CREATOR",
  ORGANISER: "ORGANISER_EVENT_CREATOR",
  SERIES: "SERIES_SESSION_CREATOR",
  EVENT: "EVENT_EDITOR",
} as const satisfies { [T in ResourceType]: RoleOn<T> };

// The foreign key column a Grant or an Access request on this resource sets.
export function resourceColumn({ type, id }: AccessResource) {
  switch (type) {
    case "CHURCH":
      return { churchId: id };
    case "ORGANISER":
      return { organiserId: id };
    case "SERIES":
      return { seriesId: id };
    case "EVENT":
      return { eventId: id };
  }
}

interface ResourceIds {
  churchId: string | null;
  organiserId: string | null;
  seriesId: string | null;
  eventId: string | null;
}

// The id of the one resource a Grant or an Access request is on.
export function resourceIdOf(row: ResourceIds): string {
  const id = row.churchId ?? row.organiserId ?? row.seriesId ?? row.eventId;
  if (!id) throw new Error("Grant or Access request has no resource");
  return id;
}
