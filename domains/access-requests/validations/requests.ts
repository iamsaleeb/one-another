import { z } from "zod";
import { text } from "@/lib/validations/limits";

export const SubmitRequestSchema = z.object({
  resourceType: z.enum(["EVENT", "SERIES", "CHURCH", "ORGANISER"]),
  resourceId: z.string().min(1),
  message: text(280).optional(),
});

export const ReviewRequestSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVED", "DENIED"]),
});

export const CancelRequestSchema = z.object({
  requestId: z.string().min(1),
});

export const RevokeAccessSchema = z.object({
  requestId: z.string().min(1),
});
