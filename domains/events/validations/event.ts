import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { questionSchema, responseValueSchema } from "../questions/validations";
import { categoryIdSchema } from "../categories";

// --- Event form schemas ---

export const createEventSchema = z.object({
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
  price: z
    .string()
    .refine((v) => v === "" || /^\d+(\.\d{1,2})?$/.test(v), {
      message: "Price must be a valid amount (e.g. 10 or 10.50)",
    })
    .transform((v) => (v === "" ? undefined : v))
    .optional(),
  isDraft: z.boolean().optional(),
  photoUrl: z.url().optional(),
  // Camp-specific fields (only used for the Camp Category). A camp's days run
  // from its start to its end, like any Event's.
  campAllowPartialRegistration: z.boolean().optional(),
  campAgenda: z
    .array(
      z.object({
        id: z.string(),
        date: z.iso.date(),
        time: z.string().optional(),
        title: text(LIMITS.shortText).min(1, "Agenda item title is required"),
        description: text(LIMITS.agendaDescription).optional(),
      })
    )
    .max(LIMITS.agendaItems)
    .optional(),
  questions: z
    .array(questionSchema)
    .max(LIMITS.questions, `At most ${LIMITS.questions} questions`)
    .optional()
    .default([]),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const saveDraftSchema = createEventSchema.extend({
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
  campAgenda: z
    .array(
      z.object({
        id: z.string(),
        date: z.string().optional().default(""),
        time: z.string().optional(),
        title: z.string().max(LIMITS.shortText).optional().default(""),
        description: z.string().max(LIMITS.agendaDescription).optional(),
      })
    )
    .max(LIMITS.agendaItems)
    .optional(),
});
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

// --- Event metadata types and parsing ---

export interface CampAgendaItem {
  id: string;
  date: string;
  time?: string;
  title: string;
  description?: string;
}

export interface EventMetadata {
  registration: {
    capacity: number | null;
    collectPhone: boolean;
    collectNotes: boolean;
  };
  camp?: {
    allowPartialRegistration: boolean;
    agenda: CampAgendaItem[];
  };
}

export interface EventAttendeeMetadata {
  selectedDays?: string[];
}

const makeRegistrationDefault = () => ({
  capacity: null as null,
  collectPhone: false,
  collectNotes: false,
});

const eventMetadataSchema = z
  .object({
    registration: z
      .object({
        capacity: z.number().nullable().catch(null),
        collectPhone: z.boolean().catch(false),
        collectNotes: z.boolean().catch(false),
      })
      .catch(makeRegistrationDefault),
    camp: z
      .object({
        allowPartialRegistration: z.boolean().default(false),
        agenda: z
          .array(
            z.object({
              id: z.string(),
              date: z.string(),
              time: z.string().optional(),
              title: z.string(),
              description: z.string().optional(),
            })
          )
          .default([])
          .catch([]),
      })
      .optional()
      .catch(undefined),
  })
  .catch(() => ({ registration: makeRegistrationDefault() }));

export function parseEventMetadata(raw: unknown): EventMetadata {
  return eventMetadataSchema.parse(raw);
}

const eventAttendeeMetadataSchema = z
  .object({
    selectedDays: z.preprocess(
      (val) =>
        Array.isArray(val)
          ? val.filter((d): d is string => typeof d === "string")
          : undefined,
      z.array(z.string()).optional()
    ),
  })
  .catch({});

export function parseEventAttendeeMetadata(
  raw: unknown
): EventAttendeeMetadata {
  return eventAttendeeMetadataSchema.parse(raw);
}
