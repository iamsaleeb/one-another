import { AbilityBuilder, subject, type ForcedSubject } from "@casl/ability";
import {
  createPrismaAbility,
  type PrismaAbility,
  type PrismaQuery,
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
  | "cancel"
  | "delete"
  // Choose who holds roles on it: answer its Access requests, add and
  // remove people.
  | "manage_people"
  | "view_attendees"
  // On Church/Organiser/Series: "may create an Event here". On a Church it
  // means hosted by the Church itself. Mirrors the Event `create` rules so
  // pickers can use accessibleBy; pinned by the consistency test.
  | "create_event"
  // On Church/Organiser: "may create a Series here". Mirrors the Series
  // `create` rules.
  | "create_series"
  | "manage";

interface Models {
  Event: Event;
  Series: Series;
  Organiser: Organiser;
  Church: Church;
}

type AppSubjects =
  | keyof Models
  | { [K in keyof Models]: Models[K] & ForcedSubject<K> }[keyof Models]
  | "all";

export type AppAbility = PrismaAbility<[Action, AppSubjects], PrismaQuery>;

type Can = AbilityBuilder<AppAbility>["can"];

// What a role lets its holder do, given the id of the resource it is on.
type Rule = (can: Can, resourceId: string) => void;
type Rules<T extends ResourceType> = Record<RoleOn<T>, Rule>;

// What each role on an Event may do there; each includes the one before.
const EVENT_HELPER: Action[] = ["view_attendees"];
const EVENT_EDITOR: Action[] = [...EVENT_HELPER, "update"];
const EVENT_MANAGER: Action[] = [
  ...EVENT_EDITOR,
  "publish",
  "cancel",
  "delete",
  "manage_people",
];

// What each role on a Series may do to the Series itself.
const SERIES_HELPER: Action[] = ["view_attendees"];
const SERIES_EDITOR: Action[] = [...SERIES_HELPER, "update"];
const SERIES_MANAGER: Action[] = [
  ...SERIES_EDITOR,
  "cancel",
  "delete",
  "manage_people",
];

// A Church or Organiser team creates Events and Series there, and becomes
// Manager of each (the Creator Grant): the team role alone runs nothing.
// Admins run everything under it as its Managers would. Only a Church role
// lets a user host as the Church itself (organiserId null).
const CHURCH_RULES = {
  CHURCH_ADMIN: (can, churchId) => {
    can(["update", "manage_people"], "Church", { id: churchId });
    can(["create_event", "create_series"], "Church", { id: churchId });
    can(["create", "update", "delete", "manage_people"], "Organiser", {
      churchId,
    });
    can(["create_event", "create_series"], "Organiser", { churchId });
    can(["create", ...SERIES_MANAGER, "create_event"], "Series", {
      churchId,
    });
    can(["create", ...EVENT_MANAGER], "Event", { churchId });
  },
  CHURCH_TEAM: (can, churchId) => {
    can(["create_event", "create_series"], "Church", { id: churchId });
    can("create", "Series", { churchId, organiserId: null });
    can("create", "Event", { churchId, organiserId: null, seriesId: null });
  },
} satisfies Rules<"CHURCH">;

// Organiser roles never reach what the Church hosts itself. Deleting an
// Organiser is left to its Church's admins.
const ORGANISER_RULES = {
  ORGANISER_ADMIN: (can, organiserId) => {
    can(["update", "manage_people"], "Organiser", { id: organiserId });
    can(["create_event", "create_series"], "Organiser", {
      id: organiserId,
    });
    can(["create", ...SERIES_MANAGER, "create_event"], "Series", {
      organiserId,
    });
    can(["create", ...EVENT_MANAGER], "Event", { organiserId });
  },
  ORGANISER_TEAM: (can, organiserId) => {
    can(["create_event", "create_series"], "Organiser", {
      id: organiserId,
    });
    can("create", "Series", { organiserId });
    can("create", "Event", { organiserId, seriesId: null });
  },
} satisfies Rules<"ORGANISER">;

// A Helper sees who is coming and nothing more, so never a draft: a draft is
// only for those who may edit it, and has nobody coming yet. Every check and
// every query built from these rules (lists, counts, the responses page)
// leaves drafts out for Helpers.
const PUBLISHED = { isDraft: false } as const;

// A Series role is that role on every session in the Series too. A Series
// Manager adds its sessions.
const SERIES_RULES = {
  SERIES_MANAGER: (can, seriesId) => {
    can([...SERIES_MANAGER, "create_event"], "Series", { id: seriesId });
    can(["create", ...EVENT_MANAGER], "Event", { seriesId });
  },
  SERIES_EDITOR: (can, seriesId) => {
    can(SERIES_EDITOR, "Series", { id: seriesId });
    can(EVENT_EDITOR, "Event", { seriesId });
  },
  SERIES_HELPER: (can, seriesId) => {
    can(SERIES_HELPER, "Series", { id: seriesId });
    can(EVENT_HELPER, "Event", { seriesId, ...PUBLISHED });
  },
} satisfies Rules<"SERIES">;

// An Event role is on that one Event, and never lets its holder create one.
const EVENT_RULES = {
  EVENT_MANAGER: (can, eventId) => {
    can(EVENT_MANAGER, "Event", { id: eventId });
  },
  EVENT_EDITOR: (can, eventId) => {
    can(EVENT_EDITOR, "Event", { id: eventId });
  },
  EVENT_HELPER: (can, eventId) => {
    can(EVENT_HELPER, "Event", { id: eventId, ...PUBLISHED });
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
export function eventSubject(
  event: Pick<Event, "id" | "churchId" | "organiserId" | "seriesId" | "isDraft">
) {
  return subject("Event", event as Event);
}

// A place an Event could be: "could a new Event be created here?", or "may
// this user choose the people of every Event here?".
export function newEventSubject(
  place: Pick<Event, "churchId" | "organiserId" | "seriesId">
) {
  return subject("Event", place as Event);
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

// Whether the user may start a new Event or Series from scratch somewhere:
// only a Church or Organiser role creates. A Series Manager adds sessions
// from the Series itself, so does not count.
export function canCreateSomewhere(
  ability: AppAbility,
  action: "create_event" | "create_series"
): boolean {
  return ability.can(action, "Church") || ability.can(action, "Organiser");
}

// True when the user holds any Grant at all (the Manage gate).
export function hasAnyGrant(ability: AppAbility): boolean {
  return ability.rules.length > 0;
}
