import type { ResourceType } from "@prisma/client";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import {
  getPendingRequestsForResource,
  getResolvedRequestsForResource,
} from "../actions/data";
import { getPeople } from "../dal/people";
import { getSessionUserId } from "@/domains/roles";
import { RESOURCE_PATHS } from "../lib/constants";
import { HelpersTabs } from "./helpers-tabs";

interface HelpersScreenProps {
  resourceType: ResourceType;
  resourceId: string;
  resourceName: string;
}

// Everyone with a role on, or who asked to help with, one Church, Organiser, Event or
// Series. Each resource's page checks the user may choose its people first.
export async function HelpersScreen({
  resourceType,
  resourceId,
  resourceName,
}: HelpersScreenProps) {
  const [userId, people, pendingRequests, resolvedRequests] = await Promise.all(
    [
      getSessionUserId(),
      getPeople({ type: resourceType, id: resourceId }),
      getPendingRequestsForResource(resourceType, resourceId),
      getResolvedRequestsForResource(resourceType, resourceId),
    ]
  );

  const resourceHref = `/${RESOURCE_PATHS[resourceType]}/${resourceId}`;

  return (
    <div className="pb-8">
      <PageHeader
        title="Helpers"
        description={<TextLink href={resourceHref}>{resourceName}</TextLink>}
      />
      <HelpersTabs
        resourceType={resourceType}
        resourceId={resourceId}
        people={people}
        userId={userId}
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`${resourceHref}/helpers`}
      />
    </div>
  );
}
