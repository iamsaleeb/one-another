import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { categoryIdSchema } from "@/domains/events/categories";
import { placeFields, requireAddress } from "@/domains/locations/lib/place";

const seriesFields = z.object({
  name: text(LIMITS.title).min(1, "Name is required"),
  description: text(LIMITS.description).min(1, "Description is required"),
  cadence: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "CUSTOM"]),
  // Where its sessions are usually held, which a new session starts with.
  ...placeFields,
  location: text(LIMITS.shortText).optional(),
  category: categoryIdSchema,
  // The browser's IANA timezone, whose calendar decides whether the Category
  // is in Season. Not stored.
  timezone: z.string().max(64).optional(),
  churchId: z.string().min(1, "Church is required"),
  // Null means the Church hosts it. Fixed when the Series is created.
  organiserId: z.string().nullable().optional(),
  photoUrl: z.url().optional(),
});

export const createSeriesSchema = seriesFields.superRefine(requireAddress, {
  when: () => true,
});

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;

// A Series stays in the Church and with the Organiser it was created with, so
// a save carries neither.
export const updateSeriesSchema = seriesFields
  .omit({ churchId: true, organiserId: true })
  .superRefine(requireAddress, { when: () => true });

export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;
