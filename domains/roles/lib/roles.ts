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

// Every resource column, for a `select` on a Grant or an Access request.
export const RESOURCE_IDS_SELECT = {
  churchId: true,
  organiserId: true,
  seriesId: true,
  eventId: true,
} as const satisfies Record<ResourceColumn, true>;

// Each resource's roles, lowest first. Each includes those below it. A Church
// or an Organiser has a team, who create Events and Series there, and Admins,
// who also run it. A Series or an Event has Managers, Editors and Helpers, on
// it alone (a Series role reaching every session in it).
export const ROLES: {
  [T in ResourceType]: readonly [RoleOn<T>, ...Array<RoleOn<T>>];
} = {
  CHURCH: ["CHURCH_TEAM", "CHURCH_ADMIN"],
  ORGANISER: ["ORGANISER_TEAM", "ORGANISER_ADMIN"],
  SERIES: ["SERIES_HELPER", "SERIES_EDITOR", "SERIES_MANAGER"],
  EVENT: ["EVENT_HELPER", "EVENT_EDITOR", "EVENT_MANAGER"],
};

export const ROLE_LABELS: Record<GrantRole, string> = {
  CHURCH_ADMIN: "Church Admin",
  CHURCH_TEAM: "Church Team",
  ORGANISER_ADMIN: "Organiser Admin",
  ORGANISER_TEAM: "Organiser Team",
  SERIES_MANAGER: "Series Manager",
  SERIES_EDITOR: "Series Editor",
  SERIES_HELPER: "Series Helper",
  EVENT_MANAGER: "Event Manager",
  EVENT_EDITOR: "Event Editor",
  EVENT_HELPER: "Event Helper",
};

// What each role lets its holder do, in a line, for whoever gives it.
export const ROLE_DESCRIPTIONS: Record<GrantRole, string> = {
  CHURCH_ADMIN: "Runs the Church, its Organisers, Events and Team",
  CHURCH_TEAM:
    "Creates Events and Series hosted by the Church, and runs those they create",
  ORGANISER_ADMIN: "Runs the Organiser, its Events and Team",
  ORGANISER_TEAM:
    "Creates Events and Series for the Organiser, and runs those they create",
  SERIES_MANAGER: "Runs the Series and every session in it",
  SERIES_EDITOR: "Edits the Series and its sessions",
  SERIES_HELPER: "Sees who is coming to each session",
  EVENT_MANAGER:
    "Runs the Event: edits, publishes, cancels, deletes, chooses its people",
  EVENT_EDITOR: "Edits the Event",
  EVENT_HELPER: "Sees who is coming and their answers",
};

// Every role, as zod's enum wants them.
export const ALL_ROLES = Object.values(ROLES).flat() as [
  GrantRole,
  ...GrantRole[],
];

// How high the role is on that kind of resource; -1 when it is not one of its
// roles.
export function rank(type: ResourceType, role: GrantRole): number {
  return (ROLES[type] as readonly GrantRole[]).indexOf(role);
}

// The lowest role on that kind of resource: what an approved Access request
// gives unless the reviewer picks another.
export function lowestRole<T extends ResourceType>(type: T): RoleOn<T> {
  return ROLES[type][0];
}

// The highest: what the creator of an Event or a Series gets on it.
export function highestRole<T extends ResourceType>(type: T): RoleOn<T> {
  return ROLES[type].at(-1) ?? ROLES[type][0];
}

// The foreign key a Grant or an Access request on this resource sets.
export function resourceColumn({ type, id }: AccessResource) {
  return { [RESOURCE_COLUMN[type]]: id } as Partial<
    Record<ResourceColumn, string>
  >;
}

// The id of the one resource a Grant or an Access request is on.
export function resourceIdOf(row: ResourceIds): string {
  const ids = COLUMNS.flatMap((column) => row[column] ?? []);
  const [id] = ids;
  if (!id || ids.length !== 1)
    throw new Error(`Expected one resource id, found ${ids.length}`);
  return id;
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
// of resource. A switch, not a lookup table, so the type (which can come from a
// request) never picks the function called; the `never` keeps it exhaustive.
export function grantKey(
  r: AccessResource,
  userId: string
): Prisma.GrantWhereUniqueInput {
  switch (r.type) {
    case "CHURCH":
      return { userId_churchId: { userId, churchId: r.id } };
    case "ORGANISER":
      return { userId_organiserId: { userId, organiserId: r.id } };
    case "SERIES":
      return { userId_seriesId: { userId, seriesId: r.id } };
    case "EVENT":
      return { userId_eventId: { userId, eventId: r.id } };
    default:
      return unknownType(r.type);
  }
}

export function requestKey(
  r: AccessResource,
  requesterId: string
): Prisma.AccessRequestWhereUniqueInput {
  switch (r.type) {
    case "CHURCH":
      return { requesterId_churchId: { requesterId, churchId: r.id } };
    case "ORGANISER":
      return { requesterId_organiserId: { requesterId, organiserId: r.id } };
    case "SERIES":
      return { requesterId_seriesId: { requesterId, seriesId: r.id } };
    case "EVENT":
      return { requesterId_eventId: { requesterId, eventId: r.id } };
    default:
      return unknownType(r.type);
  }
}

function unknownType(type: never): never {
  throw new Error(`Unknown resource type: ${String(type)}`);
}
