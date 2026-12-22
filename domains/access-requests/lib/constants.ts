import type { ResourceType } from "@prisma/client";

export const RESOURCE_PATHS: Record<ResourceType, string> = {
  EVENT: "events",
  SERIES: "series",
  CHURCH: "churches",
  ORGANISER: "organisers",
};

// Where a reviewer approves or denies one Access request.
export function reviewHref(
  type: ResourceType,
  resourceId: string,
  requestId: string
): string {
  return `/${RESOURCE_PATHS[type]}/${resourceId}/helpers/${requestId}`;
}
