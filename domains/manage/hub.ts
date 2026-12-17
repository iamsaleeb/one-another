import "server-only";

import { hasAnyGrant, type AppAbility } from "@/domains/roles/lib/ability";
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
}

export async function getManageHub(
  userId: string,
  ability: AppAbility
): Promise<ManageHub> {
  const [churches, organisers, events, series] = await Promise.all([
    getChurchTargets("manage_members", ability),
    countMyOrganisers(userId, ability),
    countManageableEvents(ability),
    countManageableSeries(ability),
  ]);
  return {
    churches: churches.length,
    organisers,
    eventsAndSeries: events + series,
  };
}

// Nothing to manage yet, such as a user who may create Events but has made
// none.
export function isEmptyHub(hub: ManageHub): boolean {
  return hub.churches + hub.organisers + hub.eventsAndSeries === 0;
}

// Whether anything on the hub waits on the user, for the dot on the Manage
// tab. Worked out when a page loads: a request another reviewer answers
// meanwhile clears it on the user's next page load.
export async function needsAttention(
  userId: string,
  ability: AppAbility
): Promise<boolean> {
  if (!hasAnyGrant(ability)) return false;
  return (await countRequestsToReview(userId, ability)) > 0;
}
