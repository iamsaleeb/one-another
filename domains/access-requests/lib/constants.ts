import type { ResourceType } from "@prisma/client";
import type { Action } from "@/domains/roles/lib/ability";

// The Capability that lets someone manage a resource's Helpers.
export const MANAGE_HELPERS = {
  EVENT: "manage_staff",
  SERIES: "manage_staff",
  CHURCH: "manage_members",
  ORGANISER: "manage_members",
} as const satisfies Record<ResourceType, Action>;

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
