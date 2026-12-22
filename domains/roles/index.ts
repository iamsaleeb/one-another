// Permissions (CASL Ability built from DB-loaded Grants; see ADR 0001)
export {
  canCreateSomewhere,
  hasAnyGrant,
  eventSubject,
  newEventSubject,
  seriesSubject,
  churchSubject,
  organiserSubject,
} from "./lib/ability";
export type { Action, AppAbility } from "./lib/ability";
export { getAbility, getSessionUserId } from "./lib/get-ability";
export { requireSignedIn } from "./lib/require-signed-in";
export { getChurchTargets, getHostTargets } from "./lib/scopes";
export type { HostTarget } from "./lib/scopes";
export type { Grants } from "./lib/grants";
