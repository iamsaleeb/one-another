import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { defineCategory, type DetailsOf } from "../define";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// One stop on the carollers' route, in the order they visit them.
const stop = z.object({
  id: z.string(),
  place: text(LIMITS.shortText).min(1, "Stop name is required"),
  // When they expect to reach it, "HH:MM" on the Event's day; blank if unsure.
  time: z
    .union([z.literal(""), z.string().regex(TIME, "Enter a time")])
    .optional(),
});

// Auto-save keeps the limits but not the minimums or trimming.
const stopDraft = z.object({
  id: z.string(),
  place: z.string().max(LIMITS.shortText).optional().default(""),
  time: z.string().max(5).optional(),
});

const details = z.object({
  route: z.array(stop).max(LIMITS.routeStops).default([]),
  bring: text(LIMITS.bring).optional().default(""),
});
const draftDetails = z.object({
  route: z.array(stopDraft).max(LIMITS.routeStops).default([]),
  bring: z.string().max(LIMITS.bring).optional().default(""),
});

export const christmasCarols = defineCategory({
  id: "CHRISTMAS_CAROLS",
  label: "Christmas Carols",
  colors: {
    bg: "bg-red-100",
    text: "text-red-700",
    on: "data-[state=on]:bg-red-100 data-[state=on]:text-red-700",
  },
  season: { from: "12-01", to: "12-26" },
  // Registration is left to whoever creates each Event.
  details: {
    v: 1,
    schema: details,
    draft: draftDetails,
    defaults: { route: [], bring: "" },
  },
});

export type CarolsDetails = DetailsOf<typeof christmasCarols>;
// A carols Event's details as the wizard holds them, possibly half-filled.
export type CarolsDetailsInput = z.input<typeof draftDetails>;
