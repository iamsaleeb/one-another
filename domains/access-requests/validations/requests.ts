import { z } from "zod";
import { text } from "@/lib/validations/limits";
import { ALL_ROLES } from "@/domains/roles/lib/roles";

export const SubmitRequestSchema = z.object({
  resourceType: z.enum(["EVENT", "SERIES", "CHURCH", "ORGANISER"]),
  resourceId: z.string().min(1),
  message: text(280).optional(),
});

export const ReviewRequestSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVED", "DENIED"]),
  // The role approving gives; the resource's lowest when left out.
  role: z.enum(ALL_ROLES).optional(),
});

export const CancelRequestSchema = z.object({
  requestId: z.string().min(1),
});

export const RevokeAccessSchema = z.object({
  requestId: z.string().min(1),
});
