import { z } from "zod";
import { reviewHref } from "@/domains/access-requests/lib/constants";
import { requesterName } from "@/domains/access-requests/lib/labels";
import { resourceName, reviewerIds } from "@/domains/roles/reviewers";
import { defineNotification } from "./define";
import { resource } from "./resource";

export const roleRequestReceived = defineNotification({
  type: "ROLE_REQUEST_RECEIVED",
  group: "running",
  label: "Role Requests Received",
  description: "Get notified when someone requests a role in your group",
  data: z.object({
    requestId: z.string(),
    requesterId: z.string(),
    resource,
  }),
  snapshot: z.object({
    requesterName: z.string(),
    resourceName: z.string(),
    url: z.string(),
  }),
  recipients: (db, { data }) =>
    reviewerIds(db, data.resource, data.requesterId),
  async snapshotFor(db, { requestId, requesterId, resource }) {
    const [requester, name] = await Promise.all([
      db.user.findUnique({
        where: { id: requesterId },
        select: { name: true },
      }),
      resourceName(db, resource),
    ]);
    return {
      requesterName: requesterName(requester?.name),
      resourceName: name,
      url: reviewHref(resource.type, resource.id, requestId),
    };
  },
  render: ({ requesterName, resourceName, url }) => ({
    title: "New helper request",
    body: `${requesterName} asked to help with ${resourceName}.`,
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
