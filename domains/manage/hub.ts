import "server-only";

import { countReportedTargets } from "@/domains/moderation/dal/reports";
import {
  hasAnyGrant,
  isPlatformAdmin,
  type AppAbility,
} from "@/domains/roles/lib/ability";
import { countRequestsToReview } from "@/domains/access-requests/dal/to-review";
import { getChurchTargets } from "@/domains/roles/lib/scopes";
import { countMyOrganisers } from "@/domains/organisers/dal/mine";
import { countManageableEvents } from "@/domains/events/dal/manageable";
import { countManageableSeries } from "@/domains/series/dal/manageable";

// How much the user runs at each level of the Role cascade: the counts behind
// the Manage hub's rows. A row whose count is 0 is left out. Not cached across
// requests: the result depends on the user's current Grants.
export interface ManageHub {
  churches: number;
  organisers: number;
  eventsAndSeries: number;
  // Targets waiting to be reviewed, or null for anyone but a platform admin,
  // whose row stays when there are none.
  reports: number | null;
}

export async function getManageHub(
  userId: string,
  ability: AppAbility
): Promise<ManageHub> {
  const [churches, organisers, events, series, reports] = await Promise.all([
    getChurchTargets("manage_people", ability),
    countMyOrganisers(userId, ability),
    countManageableEvents(ability),
    countManageableSeries(ability),
    isPlatformAdmin(ability) ? countReportedTargets(ability) : null,
  ]);
  return {
    churches: churches.length,
    organisers,
    eventsAndSeries: events + series,
    reports,
  };
}

// Nothing to manage yet, such as a user who may create Events but has made
// none.
export function isEmptyHub(hub: ManageHub): boolean {
  return (
    hub.reports === null &&
    hub.churches + hub.organisers + hub.eventsAndSeries === 0
  );
}

// Whether anything on the hub waits on the user, for the dot on the Manage
// tab. Worked out when a page loads: a request another reviewer answers
// meanwhile clears it on the user's next page load.
export async function needsAttention(
  userId: string,
  ability: AppAbility
): Promise<boolean> {
  if (!hasAnyGrant(ability)) return false;
  const [requests, reports] = await Promise.all([
    countRequestsToReview(userId, ability),
    countReportedTargets(ability),
  ]);
  return requests + reports > 0;
}
