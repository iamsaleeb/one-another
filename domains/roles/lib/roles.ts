import type { GrantRole, Prisma, ResourceType } from "@prisma/client";

// The kinds of resource a Grant can be on, and the roles each has: the one
// place that knows them all. See docs/adr/0004 for adding a role or a kind of
// resource. Type-only imports, so client components may use it.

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

// The column that holds a resource's id, on both grants and access_requests.
export const RESOURCE_COLUMN = {
  CHURCH: "churchId",
  ORGANISER: "organiserId",
  SERIES: "seriesId",
  EVENT: "eventId",
} as const satisfies Record<ResourceType, string>;

export type ResourceColumn = (typeof RESOURCE_COLUMN)[ResourceType];
export type ResourceIds = Record<ResourceColumn, string | null>;

const COLUMNS = Object.values(RESOURCE_COLUMN);

// Each resource's roles, lowest first.
export const ROLES: { [T in ResourceType]: ReadonlyArray<RoleOn<T>> } = {
  CHURCH: ["CHURCH_EVENT_CREATOR", "CHURCH_EVENT_MANAGER", "CHURCH_ADMIN"],
  ORGANISER: ["ORGANISER_EVENT_CREATOR", "ORGANISER_MANAGER"],
  SERIES: ["SERIES_SESSION_CREATOR", "SERIES_MANAGER"],
  EVENT: ["EVENT_EDITOR", "EVENT_MANAGER"],
};

export const ROLE_LABELS: Record<GrantRole, string> = {
  CHURCH_ADMIN: "Church Admin",
  CHURCH_EVENT_MANAGER: "Event Manager",
  CHURCH_EVENT_CREATOR: "Event Creator",
  ORGANISER_MANAGER: "Organiser Manager",
  ORGANISER_EVENT_CREATOR: "Event Creator",
  SERIES_MANAGER: "Series Manager",
  SERIES_SESSION_CREATOR: "Session Creator",
  EVENT_MANAGER: "Event Manager",
  EVENT_EDITOR: "Event Editor",
};

// How high the role is on that kind of resource; -1 when it is not one of its
// roles.
export function rank(type: ResourceType, role: GrantRole): number {
  return (ROLES[type] as readonly GrantRole[]).indexOf(role);
}

// The role an Access request asks for: always its resource's Helper role, so
// it is not stored.
export const REQUESTED_ROLE = {
  CHURCH: "CHURCH_EVENT_CREATOR",
  ORGANISER: "ORGANISER_EVENT_CREATOR",
  SERIES: "SERIES_SESSION_CREATOR",
  EVENT: "EVENT_EDITOR",
} as const satisfies { [T in ResourceType]: RoleOn<T> };

// The foreign key a Grant or an Access request on this resource sets.
export function resourceColumn({ type, id }: AccessResource) {
  return { [RESOURCE_COLUMN[type]]: id } as Partial<
    Record<ResourceColumn, string>
  >;
}

// The id of the one resource a Grant or an Access request is on.
export function resourceIdOf(row: ResourceIds): string {
  const ids = COLUMNS.flatMap((column) => row[column] ?? []);
  if (ids.length !== 1)
    throw new Error(`Expected one resource id, found ${ids.length}`);
  return ids[0];
}

// The resource ids set among `ids`, each as a filter: "on any of these".
export function onAnyOf(ids: Partial<ResourceIds>) {
  return COLUMNS.flatMap((column) => {
    const id = ids[column];
    return id ? [{ [column]: id }] : [];
  });
}

// A new Grant row. Every Grant is written from one of these, so this is where
// a role is kept to its own kind of resource; the database does not check it.
export function grantRow(
  resource: AccessResource,
  userId: string,
  role: GrantRole,
  assignedBy: string | null = null
) {
  if (rank(resource.type, role) < 0)
    throw new Error(`${role} is not a role on ${resource.type}`);
  return { userId, role, assignedBy, ...resourceColumn(resource) };
}

// The unique key of a user's Grant, and of their Access request, on each kind
// of resource. Spelled out so the compiler checks each against the schema.
const GRANT_KEY = {
  CHURCH: (userId, churchId) => ({ userId_churchId: { userId, churchId } }),
  ORGANISER: (userId, organiserId) => ({
    userId_organiserId: { userId, organiserId },
  }),
  SERIES: (userId, seriesId) => ({ userId_seriesId: { userId, seriesId } }),
  EVENT: (userId, eventId) => ({ userId_eventId: { userId, eventId } }),
} satisfies Record<
  ResourceType,
  (userId: string, id: string) => Prisma.GrantWhereUniqueInput
>;

const REQUEST_KEY = {
  CHURCH: (requesterId, churchId) => ({
    requesterId_churchId: { requesterId, churchId },
  }),
  ORGANISER: (requesterId, organiserId) => ({
    requesterId_organiserId: { requesterId, organiserId },
  }),
  SERIES: (requesterId, seriesId) => ({
    requesterId_seriesId: { requesterId, seriesId },
  }),
  EVENT: (requesterId, eventId) => ({
    requesterId_eventId: { requesterId, eventId },
  }),
} satisfies Record<
  ResourceType,
  (requesterId: string, id: string) => Prisma.AccessRequestWhereUniqueInput
>;

export function grantKey(
  r: AccessResource,
  userId: string
): Prisma.GrantWhereUniqueInput {
  return GRANT_KEY[r.type](userId, r.id);
}

export function requestKey(
  r: AccessResource,
  requesterId: string
): Prisma.AccessRequestWhereUniqueInput {
  return REQUEST_KEY[r.type](requesterId, r.id);
}
