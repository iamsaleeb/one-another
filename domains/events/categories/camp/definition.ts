import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { defineCategory, type DetailsOf } from "../define";

const agendaItem = z.object({
  id: z.string(),
  date: z.iso.date(),
  time: z.string().optional(),
  title: text(LIMITS.shortText).min(1, "Agenda item title is required"),
  description: text(LIMITS.agendaDescription).optional(),
});

// Auto-save keeps the limits but not the minimums or trimming.
const agendaItemDraft = z.object({
  id: z.string(),
  date: z.string().optional().default(""),
  time: z.string().optional(),
  title: z.string().max(LIMITS.shortText).optional().default(""),
  description: z.string().max(LIMITS.agendaDescription).optional(),
});

const details = z.object({
  agenda: z.array(agendaItem).max(LIMITS.agendaItems).default([]),
});
const draftDetails = z.object({
  agenda: z.array(agendaItemDraft).max(LIMITS.agendaItems).default([]),
});

export const camp = defineCategory({
  id: "CAMP",
  label: "Camp",
  colors: {
    bg: "bg-orange-100",
    text: "text-orange-700",
    on: "data-[state=on]:bg-orange-100 data-[state=on]:text-orange-700",
  },
  // What a camp collects at registration depends on it, so it always takes
  // registrations, and its Attendees may come for only some of its days.
  registration: "required",
  partialDays: true,
  details: {
    v: 1,
    schema: details,
    draft: draftDetails,
    defaults: { agenda: [] },
  },
});

export type CampDetails = DetailsOf<typeof camp>;
// A camp's details as the wizard holds them, possibly half-filled.
export type CampDetailsInput = z.input<typeof draftDetails>;
export type CampAgendaItem = CampDetails["agenda"][number];
