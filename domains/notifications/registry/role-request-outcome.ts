import { GrantRole } from "@prisma/client";
import { z } from "zod";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { resourceName } from "@/domains/roles/reviewers";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import { defineNotification } from "./define";
import { resource } from "./resource";

const decision = z.enum(["APPROVED", "DENIED"]);

// "a Series Helper", "an Organiser Team member".
function aRole(label: string): string {
  const article = /^[AEIOU]/.test(label) ? "an" : "a";
  const noun = label.endsWith(" Team") ? `${label} member` : label;
  return `${article} ${noun}`;
}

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
    title: resourceName,
    body:
      decision === "APPROVED"
        ? `You're now ${aRole(roleLabel)}`
        : "Your request wasn't approved",
    url,
  }),
  channels: ["PUSH"],
  pushDefault: true,
});
