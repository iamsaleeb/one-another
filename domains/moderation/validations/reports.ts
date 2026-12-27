import { ReportReason, ReportTargetType, ResourceType } from "@prisma/client";
import { z } from "zod";
import { idSchema } from "@/lib/validations/id";
import { LIMITS, text } from "@/lib/validations/limits";

export const targetSchema = z.object({
  type: z.enum(ReportTargetType),
  id: idSchema,
});

// What the report form holds; its target comes from where it was opened.
export const reportFormSchema = z
  .object({
    reason: z.enum(ReportReason, { error: "Choose a reason" }),
    note: text(LIMITS.message).optional(),
  })
  .refine((r) => r.reason !== "OTHER" || !!r.note, {
    path: ["note"],
    error: "Tell us what's wrong",
  });

export type ReportFormInput = z.input<typeof reportFormSchema>;

export const submitReportSchema = reportFormSchema
  .and(
    z.object({
      target: targetSchema,
      seenOn: z.object({ type: z.enum(ResourceType), id: idSchema }).optional(),
    })
  )
  .refine((r) => r.target.type !== "USER" || !!r.seenOn, {
    path: ["seenOn"],
    error: "Say where you saw them",
  });

export type SubmitReportInput = z.output<typeof submitReportSchema>;

export const removalFormSchema = z.object({
  reason: text(LIMITS.message).min(1, "Say why it is being removed"),
});

export type RemovalFormValues = z.infer<typeof removalFormSchema>;

export const removeReportedSchema = removalFormSchema.extend({
  target: targetSchema,
});
