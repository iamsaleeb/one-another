import { AbilityBuilder, subject } from "@casl/ability";
import {
  createPrismaAbility,
  type PrismaAbility,
  type PrismaQuery,
  type Subjects,
} from "@casl/prisma";
import type {
  Church,
  Event,
  Organiser,
  GrantRole,
  ResourceType,
  Series,
} from "@prisma/client";
import type { Grants } from "./grants";
import type { RoleOn } from "./roles";

export type Action =
  | "create"
  | "update"
  | "publish"
  | "delete"
  | "manage_staff"
  | "view_attendees"
  | "scan_attendees"
  | "manage_members"
  // On Church/Organiser/Series: "may create an Event here". On a Church it
  // means hosted by the Church itself. Mirrors the Event `create` rules so
  // pickers can use accessibleBy; pinned by the consistency test.
  | "create_event"
  // On Church/Organiser: "may create a Series here". Mirrors the Series
  // `create` rules.
  | "create_series"
  | "manage";

type AppSubjects =
  | Subjects<{
      Event: Event;
      Series: Series;
      Organiser: Organiser;
      Church: Church;
    }>
  | "all";

export type AppAbility = PrismaAbility<[Action, AppSubjects], PrismaQuery>;

type Can = AbilityBuilder<AppAbility>["can"];

// What a role lets its holder do, given the id of the resource it is on.
type Rule = (can: Can, resourceId: string) => void;
type Rules<T extends ResourceType> = Record<RoleOn<T>, Rule>;

const ALL_EVENT_ACTIONS: Action[] = [
  "create",
  "update",
  "publish",
  "delete",
  "manage_staff",
  "view_attendees",
  "scan_attendees",
];

const EVENT_STAFF_ACTIONS: Action[] = [
  "update",
  "publish",
  "delete",
  "manage_staff",
  "view_attendees",
  "scan_attendees",
];

const EDIT_EVENT_ACTIONS: Action[] = ["update", "publish", "delete"];

// Church Grants cascade to every Organiser, Series and Event in the Church.
// `create` on an Event or Series matches whatever its Organiser, so only a
// Church Grant lets a user host as the Church itself.
const CHURCH_RULES = {
  CHURCH_ADMIN: (can, churchId) => {
    can(["update", "manage_members"], "Church", { id: churchId });
    can(["create", "update", "delete", "manage_members"], "Organiser", {
      churchId,
    });
    can(["create_event", "create_series"], "Organiser", { churchId });
    can(ALL_EVENT_ACTIONS, "Event", { churchId });
    can(["create", "update", "delete", "manage_staff"], "Series", {
      churchId,
    });
    can("create_series", "Church", { id: churchId });
    can("create_event", "Church", { id: churchId });
    can("create_event", "Series", { churchId });
  },
  CHURCH_EVENT_MANAGER: (can, churchId) => {
    can(ALL_EVENT_ACTIONS, "Event", { churchId });
    can(["create", "update", "delete", "manage_staff"], "Series", {
      churchId,
    });
    can(["create_event", "create_series"], "Organiser", { churchId });
    can("create_series", "Church", { id: churchId });
    can("create_event", "Church", { id: churchId });
    can("create_event", "Series", { churchId });
  },
  CHURCH_EVENT_CREATOR: (can, churchId) => {
    can("create", "Event", { churchId });
    can("create_event", "Organiser", { churchId });
    can("create_event", "Church", { id: churchId });
    can("create_event", "Series", { churchId });
  },
} satisfies Rules<"CHURCH">;

// Organiser Grants cascade to every Series and Event it hosts. They never
// match an Event or Series hosted by the Church itself (organiserId null).
// Deleting an Organiser is left to its Church's admins.
const ORGANISER_RULES = {
  ORGANISER_MANAGER: (can, organiserId) => {
    can(["update", "manage_members"], "Organiser", { id: organiserId });
    can(ALL_EVENT_ACTIONS, "Event", { organiserId });
    can(["create", "update", "delete", "manage_staff"], "Series", {
      organiserId,
    });
    can(["create_event", "create_series"], "Organiser", { id: organiserId });
    can("create_event", "Series", { organiserId });
  },
  ORGANISER_EVENT_CREATOR: (can, organiserId) => {
    can("create", "Event", { organiserId });
    can("create_event", "Organiser", { id: organiserId });
    can("create_event", "Series", { organiserId });
  },
} satisfies Rules<"ORGANISER">;

// Series Grants cascade to every Event in the Series. A Series manager also
// manages each session's Helpers, but not its attendees.
const SERIES_RULES = {
  SERIES_MANAGER: (can, seriesId) => {
    can(["update", "manage_staff"], "Series", { id: seriesId });
    can(["create", ...EDIT_EVENT_ACTIONS, "manage_staff"], "Event", {
      seriesId,
    });
    can("create_event", "Series", { id: seriesId });
  },
  SERIES_SESSION_CREATOR: (can, seriesId) => {
    can("create", "Event", { seriesId });
    can("create_event", "Series", { id: seriesId });
  },
} satisfies Rules<"SERIES">;

const EVENT_RULES = {
  EVENT_MANAGER: (can, eventId) => {
    can(EVENT_STAFF_ACTIONS, "Event", { id: eventId });
  },
  EVENT_EDITOR: (can, eventId) => {
    can(EDIT_EVENT_ACTIONS, "Event", { id: eventId });
  },
} satisfies Rules<"EVENT">;

const ROLE_RULES: Record<GrantRole, Rule> = {
  ...CHURCH_RULES,
  ...ORGANISER_RULES,
  ...SERIES_RULES,
  ...EVENT_RULES,
};

// Pure: Grants in, Ability out. `null` is a guest, who may do nothing.
export function buildAbility(grants: Grants | null): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createPrismaAbility);
  if (grants?.isPlatformAdmin) can("manage", "all");
  for (const { role, resourceId } of grants?.held ?? [])
    ROLE_RULES[role](can, resourceId);
  return build();
}

// Typed subjects. Each requires every field the rules read, so a record loaded
// with a too-narrow `select` fails to compile instead of silently denying.
// An Event without `id` asks "could a new Event be created here?".
export function eventSubject(
  event: Pick<Event, "churchId" | "organiserId" | "seriesId"> & { id?: string }
) {
  return subject("Event", event as Event);
}

export function seriesSubject(
  series: Pick<Series, "churchId" | "organiserId"> & { id?: string }
) {
  return subject("Series", series as Series);
}

// Without `id`, asks "could a new Organiser be created in this Church?".
export function organiserSubject(
  organiser: Pick<Organiser, "churchId"> & { id?: string }
) {
  return subject("Organiser", organiser as Organiser);
}

export function churchSubject(church: Pick<Church, "id">) {
  return subject("Church", church as Church);
}

// A platform admin may do anything anywhere.
export function isPlatformAdmin(ability: AppAbility): boolean {
  return ability.rules.some(
    (r) => r.action === "manage" && r.subject === "all" && !r.inverted
  );
}

// True when the user holds any Grant at all (the Manage gate).
export function hasAnyGrant(ability: AppAbility): boolean {
  return ability.rules.length > 0;
}
