import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { questionSchema, responseValueSchema } from "../questions/validations";
import { categoryIdSchema } from "../categories";
import { refineDetailsTo } from "../categories/details";

// --- Event form schemas ---

// The fields of an Event form. Its Category details are checked against the
// Category it names (see refineDetailsTo), so neither schema below is extended
// further: Zod refuses to extend a refined object.
const eventFields = z.object({
  title: text(LIMITS.title).min(1, "Title is required"),
  date: z.iso.date(),
  time: z.iso.time(),
  datetimeISO: z.iso.datetime().optional(),
  endDate: z.iso.date(),
  endTime: z.iso.time(),
  endDatetimeISO: z.iso.datetime().optional(),
  // The browser's IANA timezone; an unknown one is ignored.
  timezone: z.string().max(64).optional(),
  location: text(LIMITS.shortText).min(1, "Location is required"),
  host: text(LIMITS.shortText).min(1, "Host is required"),
  category: categoryIdSchema,
  description: text(LIMITS.description).min(1, "Description is required"),
  churchId: z.string().optional(),
  // Its Organiser; null means the Church hosts it. A session always has its
  // Series' Organiser, whatever is sent.
  organiserId: z.string().nullable().optional(),
  seriesId: z.string().optional(),
  requiresRegistration: z.boolean().optional(),
  capacity: z
    .number()
    .int()
    .positive()
    .max(LIMITS.capacity, `Capacity can be at most ${LIMITS.capacity}`)
    .optional(),
  collectPhone: z.boolean().optional(),
  collectNotes: z.boolean().optional(),
  // Attendees choose which of its days they come to; only where the Category
  // allows it. An Event's days run from its start to its end.
  allowPartialDays: z.boolean().optional(),
  price: z
    .string()
    .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), {
      message: "Price must be a valid amount (e.g. 10 or 10.50)",
    })
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  isDraft: z.boolean().optional(),
  photoUrl: z.url().optional(),
  // The fields only its Category has (see domains/events/categories).
  details: z.record(z.string(), z.unknown()).optional(),
  questions: z
    .array(questionSchema)
    .max(LIMITS.questions, `At most ${LIMITS.questions} questions`)
    .optional()
    .default([]),
});

export const createEventSchema = eventFields.superRefine(
  ...refineDetailsTo.publish
);

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const saveDraftSchema = eventFields
  .extend({
    date: z.string().optional().default(""),
    time: z.string().optional().default(""),
    endDate: z.string().optional().default(""),
    endTime: z.string().optional().default(""),
    // Drafts keep the limits but not the minimums or trimming: auto-save runs
    // mid-typing.
    location: z.string().max(LIMITS.shortText).optional().default(""),
    host: z.string().max(LIMITS.shortText).optional().default(""),
    description: z.string().max(LIMITS.description).optional().default(""),
    // A draft may have no Category yet, but never an unknown one.
    category: categoryIdSchema.or(z.literal("")).optional().default(""),
    title: z.string().max(LIMITS.title).optional().default(""),
  })
  .superRefine(...refineDetailsTo.saveDraft);
export type SaveDraftInput = z.infer<typeof saveDraftSchema>;

export const cancelEventSchema = z.object({
  reason: text(LIMITS.message).min(1, "Give attendees a reason"),
});
export type CancelEventInput = z.infer<typeof cancelEventSchema>;

export const registrationFormSchema = z.object({
  phone: text(LIMITS.phone)
    .transform((v) => v || undefined)
    .optional(),
  notes: text(LIMITS.notes)
    .transform((v) => v || undefined)
    .optional(),
  selectedDays: z.array(z.string()).optional(),
  responses: z.record(z.string().min(1), responseValueSchema).optional(),
});

export type RegistrationFormValues = z.infer<typeof registrationFormSchema>;
