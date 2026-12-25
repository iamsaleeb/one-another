import { GrantRole } from "@prisma/client";
import { z } from "zod";
import { RESOURCE_PATHS } from "@/domains/access-requests/lib/constants";
import { resourceName } from "@/domains/roles/reviewers";
import { ROLE_LABELS } from "@/domains/roles/lib/roles";
import type { Db } from "@/lib/db";
import { resource } from "./resource";

// What the types that tell someone about a role of theirs share.

// "a Series Helper", "an Organiser Team member".
export function aRole(label: string): string {
  const article = /^[AEIOU]/.test(label) ? "an" : "a";
  const noun = label.endsWith(" Team") ? `${label} member` : label;
  return `${article} ${noun}`;
}

// A role given to someone, or taken from them.
export const roleChangeData = z.object({
  userId: z.string(),
  resource,
  role: z.enum(GrantRole),
});

export const roleChangeSnapshot = z.object({
  resourceName: z.string(),
  roleLabel: z.string(),
  url: z.string(),
});

export async function roleChangeSnapshotFor(
  db: Db,
  { resource, role }: z.infer<typeof roleChangeData>
): Promise<z.infer<typeof roleChangeSnapshot>> {
  return {
    resourceName: await resourceName(db, resource),
    roleLabel: ROLE_LABELS[role],
    url: `/${RESOURCE_PATHS[resource.type]}/${resource.id}`,
  };
}
