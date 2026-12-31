import { z } from "zod";
import { reviewHref } from "@/domains/access-requests/lib/constants";
import { requesterName } from "@/domains/access-requests/lib/labels";
import { takesHelpers } from "@/domains/events/lib/helpers-wanted";
import {
  RESOURCE_IDS_SELECT,
  resourceIdOf,
  type AccessResource,
} from "@/domains/roles/lib/roles";
import { resourceName, reviewerIds, roleOn } from "@/domains/roles/reviewers";
import { isListed } from "@/domains/series/lib/visibility";
import { defineNotification } from "./define";

export const nudgeRequestsWaiting = defineNotification({
  type: "NUDGE_REQUESTS_WAITING",
  group: "running",
  label: "Requests Still Waiting",
  description: "Get reminded when a request to help has waited two days",
  data: z.object({ requestId: z.string() }),
  snapshot: z.object({
    requesterName: z.string(),
    resourceName: z.string(),
    url: z.string(),
  }),
  async recipients(db, { data: { requestId } }) {
    const request = await db.accessRequest.findUnique({
      where: { id: requestId },
      select: {
        status: true,
        requesterId: true,
        resourceType: true,
        ...RESOURCE_IDS_SELECT,
        event: {
          select: {
            isDraft: true,
            datetime: true,
            cancelledAt: true,
            removedAt: true,
            series: { select: { removedAt: true } },
          },
        },
        series: { select: { removedAt: true, cancelledAt: true } },
      },
    });
    // A request on an Event that no longer takes Helpers, or on a removed or
    // cancelled Series, waits on nobody.
    if (
      request?.status !== "PENDING" ||
      (request.event && !takesHelpers(request.event)) ||
      (request.series && !isListed(request.series))
    )
      return [];
    const resource: AccessResource = {
      type: request.resourceType,
      id: resourceIdOf(request),
    };
    // A request asks for the lowest role, so any Grant given there since
    // answers it.
    if (await roleOn(db, resource, request.requesterId)) return [];
    return reviewerIds(db, resource, request.requesterId);
  },
  async snapshotFor(db, { requestId }) {
    const request = await db.accessRequest.findUnique({
      where: { id: requestId },
      select: {
        resourceType: true,
        ...RESOURCE_IDS_SELECT,
        requester: { select: { name: true } },
      },
    });
    if (!request) return null;
    const resource = {
      type: request.resourceType,
      id: resourceIdOf(request),
    };
    return {
      requesterName: requesterName(request.requester.name),
      resourceName: await resourceName(db, resource),
      url: reviewHref(resource.type, resource.id, requestId),
    };
  },
  render: ({ requesterName, resourceName, url }) => ({
    title: resourceName,
    body: `${requesterName} is still waiting for an answer`,
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
