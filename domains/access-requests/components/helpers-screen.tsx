import type { ResourceType } from "@prisma/client";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import {
  getPendingRequestsForResource,
  getResolvedRequestsForResource,
} from "../actions/data";
import { RESOURCE_PATHS } from "../lib/constants";
import { HelpersTabs } from "./helpers-tabs";

interface HelpersScreenProps {
  resourceType: ResourceType;
  resourceId: string;
  resourceName: string;
}

// Everyone who helps, or asked to, with one Church, Organiser, Event or
// Series. Each resource's page checks the user may choose its people first.
export async function HelpersScreen({
  resourceType,
  resourceId,
  resourceName,
}: HelpersScreenProps) {
  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource(resourceType, resourceId),
    getResolvedRequestsForResource(resourceType, resourceId),
  ]);

  const resourceHref = `/${RESOURCE_PATHS[resourceType]}/${resourceId}`;

  return (
    <div className="pb-8">
      <PageHeader
        title="Helpers"
        description={<TextLink href={resourceHref}>{resourceName}</TextLink>}
      />
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`${resourceHref}/helpers`}
      />
    </div>
  );
}
