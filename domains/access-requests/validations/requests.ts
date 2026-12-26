import { z } from "zod";
import { text } from "@/lib/validations/limits";
import type { ResourceType } from "@prisma/client";
import { ALL_ROLES, rank } from "@/domains/roles/lib/roles";

const RoleSchema = z.enum(ALL_ROLES);

// The approve form: one of the roles on that kind of resource. The server
// checks the same, whatever the form sent.
export function approveFormSchema(resourceType: ResourceType) {
  return z.object({
    role: RoleSchema.refine((role) => rank(resourceType, role) >= 0, {
      message: "Pick one of the roles offered.",
    }),
  });
}

const ResourceTypeSchema = z.enum(["EVENT", "SERIES", "CHURCH", "ORGANISER"]);

export const SubmitRequestSchema = z.object({
  resourceType: ResourceTypeSchema,
  resourceId: z.string().min(1),
  message: text(280).optional(),
});

export const ReviewRequestSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVED", "DENIED"]),
  // The role approving gives; the resource's lowest when left out.
  role: RoleSchema.optional(),
});

export const CancelRequestSchema = z.object({
  requestId: z.string().min(1),
});

export const RevokeAccessSchema = z.object({
  requestId: z.string().min(1),
});

export const RemovePersonSchema = z.object({
  resourceType: ResourceTypeSchema,
  resourceId: z.string().min(1),
  userId: z.string().min(1),
});
