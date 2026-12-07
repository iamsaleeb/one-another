import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { categoryIdSchema } from "@/domains/events/categories";

export const createSeriesSchema = z.object({
  name: text(LIMITS.title).min(1, "Name is required"),
  description: text(LIMITS.description).min(1, "Description is required"),
  cadence: z.enum(["WEEKLY", "BIWEEKLY", "MONTHLY", "CUSTOM"]),
  location: text(LIMITS.shortText).min(1, "Location is required"),
  host: text(LIMITS.shortText).min(1, "Host is required"),
  category: categoryIdSchema,
  // The browser's IANA timezone, whose calendar decides whether the Category
  // is in Season. Not stored.
  timezone: z.string().max(64).optional(),
  churchId: z.string().min(1, "Church is required"),
  // Null means the Church hosts it. Fixed when the Series is created.
  organiserId: z.string().nullable().optional(),
  photoUrl: z.url().optional(),
});

export type CreateSeriesInput = z.infer<typeof createSeriesSchema>;

// A Series stays in the Church and with the Organiser it was created with, so
// a save carries neither.
export const updateSeriesSchema = createSeriesSchema.omit({
  churchId: true,
  organiserId: true,
});

export type UpdateSeriesInput = z.infer<typeof updateSeriesSchema>;
