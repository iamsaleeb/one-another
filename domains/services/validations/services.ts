import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { idSchema } from "@/lib/validations/id";
import { DAY_LABELS } from "../schedule";
import { LANGUAGES, OTHER, SERVICE_NAME_IDS, type LanguageId } from "../names";
import type { DayOfWeek } from "@prisma/client";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// A calendar day that exists, YYYY-MM-DD.
export const daySchema = z.string().refine(
  (day) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) return false;
    const date = new Date(`${day}T00:00:00Z`);
    // 30 February reads as a day in March.
    return !isNaN(date.getTime()) && date.toISOString().startsWith(day);
  },
  { error: "Enter a date" }
);

const DATES = 10;
// More than any Church holds in a week.
const PASSION_WEEK_SERVICES = 200;

const fields = {
  name: z.enum(SERVICE_NAME_IDS, { error: "Pick a service" }),
  customName: text(LIMITS.personName),
  language: z.enum(["", ...(Object.keys(LANGUAGES) as LanguageId[])]),
  note: text(LIMITS.personName),
  startTime: z.string(),
  endTime: z.string().nullable(),
};

type Fields = z.output<z.ZodObject<typeof fields>>;

function checkFields(
  service: Fields,
  ctx: z.RefinementCtx,
  path: Array<string | number> = []
) {
  const issue = (field: keyof Fields, message: string) =>
    ctx.addIssue({ code: "custom", path: [...path, field], message });

  if (service.name === OTHER && !service.customName)
    issue("customName", "Name is required");
  if (!service.startTime) issue("startTime", "Start time is required");
  else if (!TIME.test(service.startTime)) issue("startTime", "Enter a time");
  if (service.endTime) {
    if (!TIME.test(service.endTime)) issue("endTime", "Enter a time");
    else if (service.endTime === service.startTime)
      issue("endTime", "End must differ from the start");
  }
}

// As stored: a name typed before another was picked is dropped.
function tidy<T extends Fields>(service: T): T {
  return {
    ...service,
    customName: service.name === OTHER ? service.customName : "",
    endTime: service.endTime || null,
  };
}

export const weeklyServiceSchema = z
  .object({
    ...fields,
    day: z.enum(Object.keys(DAY_LABELS) as [DayOfWeek, ...DayOfWeek[]], {
      error: "Pick a day",
    }),
  })
  .superRefine((service, ctx) => checkFields(service, ctx))
  .transform(tidy);

export type WeeklyServiceInput = z.output<typeof weeklyServiceSchema>;
export type WeeklyServiceValues = z.input<typeof weeklyServiceSchema>;

export const datedServiceSchema = z
  .object({
    ...fields,
    dates: z
      .array(daySchema)
      .min(1, "Add a date")
      .max(DATES, `Add up to ${DATES} dates at once`)
      .transform((dates) => [...new Set(dates)]),
  })
  .superRefine((service, ctx) => checkFields(service, ctx))
  .transform(tidy);

export type DatedServiceInput = z.output<typeof datedServiceSchema>;
export type DatedServiceValues = z.input<typeof datedServiceSchema>;

const isBlank = (service: Fields) => !service.startTime && !service.endTime;

// The whole week at once. A service left without times isn't held.
export const passionWeekSchema = z.object({
  // Its Lazarus Saturday.
  from: daySchema,
  // The saved services the form was opened with, which it replaces.
  loadedIds: z.array(idSchema).max(PASSION_WEEK_SERVICES),
  services: z
    .array(z.object({ ...fields, date: daySchema }))
    .max(PASSION_WEEK_SERVICES)
    .superRefine((services, ctx) =>
      services.forEach((service, i) => {
        if (!isBlank(service)) checkFields(service, ctx, [i]);
      })
    )
    .transform((services) => services.filter((s) => !isBlank(s)).map(tidy)),
});

export type PassionWeekInput = z.output<typeof passionWeekSchema>;
export type PassionWeekValues = z.input<typeof passionWeekSchema>;
