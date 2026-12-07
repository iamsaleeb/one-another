import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";

// An Organiser's profile (see GLOSSARY.md). Its Church is fixed when it is
// created, so a save carries no Church.
export const organiserSchema = z.object({
  name: text(LIMITS.title).min(1, "Name is required"),
  description: text(LIMITS.description).min(1, "Description is required"),
  photoUrl: z.url().optional(),
});

export type OrganiserInput = z.infer<typeof organiserSchema>;

export const createOrganiserSchema = organiserSchema.extend({
  churchId: z.string().min(1, "Church is required"),
});

export type CreateOrganiserInput = z.infer<typeof createOrganiserSchema>;
