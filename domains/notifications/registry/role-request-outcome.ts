import { GrantRole } from "@prisma/client";
import { z } from "zod";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { resourceName } from "@/domains/roles/reviewers";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import { defineNotification } from "./define";
import { resource } from "./resource";

const decision = z.enum(["APPROVED", "DENIED"]);

export const roleRequestOutcome = defineNotification({
  type: "ROLE_REQUEST_OUTCOME",
  group: "roles",
  label: "Role Request Outcomes",
  description: "Get notified when your role request is approved or denied",
  data: z.object({
    requesterId: z.string(),
    resource,
    decision,
    role: z.enum(GrantRole),
  }),
  snapshot: z.object({
    resourceName: z.string(),
    decision,
    roleLabel: z.string(),
    url: z.string(),
  }),
  recipients: async (_db, { data }) => [data.requesterId],
  async snapshotFor(db, { resource, decision, role }) {
    return {
      resourceName: await resourceName(db, resource),
      decision,
      roleLabel: ROLE_LABELS[role],
      url: `/${RESOURCE_PATHS[resource.type]}/${resource.id}`,
    };
  },
  render: ({ resourceName, decision, roleLabel, url }) => ({
    ...(decision === "APPROVED"
      ? {
          title: "Request approved",
          body: `Approved as ${roleLabel} for ${resourceName}.`,
        }
      : {
          title: "Request declined",
          body: `Your request to help with ${resourceName} was declined.`,
        }),
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
