import { z } from "zod";
import { LIMITS, text } from "@/lib/validations/limits";
import { idSchema } from "@/lib/validations/id";
import { DAY_LABELS } from "../schedule";
import {
  FEAST_NAMES,
  isFeast,
  LANGUAGES,
  OTHER,
  PASSION_WEEK_DAYS,
  PASSION_WEEK_NAMES,
  REGULAR_NAMES,
  type LanguageId,
  type ServiceNameId,
} from "../names";
import type { DayOfWeek, PassionWeekDay } from "@prisma/client";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const NO_DATE = "Enter a date";

// A calendar day that exists, YYYY-MM-DD.
export const daySchema = z.string().refine(
  (day) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(day)) return false;
    const date = new Date(`${day}T00:00:00Z`);
    // 30 February reads as a day in March.
    return !isNaN(date.getTime()) && date.toISOString().startsWith(day);
  },
  { error: NO_DATE }
);

// More than any Church holds in a week.
const PASSION_WEEK_SERVICES = 200;

const oneOf = (names: ReadonlyArray<{ id: ServiceNameId }>) =>
  z.enum(names.map((n) => n.id) as [ServiceNameId, ...ServiceNameId[]], {
    error: "Pick a service",
  });

const details = {
  language: z.enum(["", ...(Object.keys(LANGUAGES) as LanguageId[])]),
  note: text(LIMITS.personName),
  startTime: z.string(),
  endTime: z.string().nullable(),
};
// What the admin calls it, when its name is Other.
const customName = text(LIMITS.personName);

type Fields = z.output<z.ZodObject<typeof details>> & {
  name: ServiceNameId;
  customName?: string;
};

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
    ...(service.name !== OTHER &&
      service.customName !== undefined && { customName: "" }),
    endTime: service.endTime || null,
  };
}

export const weeklyServiceSchema = z
  .object({
    name: oneOf(REGULAR_NAMES),
    customName,
    ...details,
    day: z.enum(Object.keys(DAY_LABELS) as [DayOfWeek, ...DayOfWeek[]], {
      error: "Pick a day",
    }),
  })
  .superRefine((service, ctx) => checkFields(service, ctx))
  .transform(tidy);

export type WeeklyServiceInput = z.output<typeof weeklyServiceSchema>;
export type WeeklyServiceValues = z.input<typeof weeklyServiceSchema>;

// Its name gives its dates.
export const feastServiceSchema = z
  .object({ name: oneOf(FEAST_NAMES), ...details })
  .superRefine((service, ctx) => checkFields(service, ctx))
  .transform(tidy);

export type FeastServiceInput = z.output<typeof feastServiceSchema>;
export type FeastServiceValues = z.input<typeof feastServiceSchema>;

export const datedServiceSchema = z
  .object({
    name: oneOf(REGULAR_NAMES),
    customName,
    ...details,
    date: daySchema,
  })
  .superRefine((service, ctx) => checkFields(service, ctx))
  .transform(tidy);

export type DatedServiceInput = z.output<typeof datedServiceSchema>;
export type DatedServiceValues = z.input<typeof datedServiceSchema>;

// The one form for both: a feast, or a service on a date. The server checks it
// again as the one it is.
export const specialServiceSchema = z
  .object({
    name: oneOf([...REGULAR_NAMES, ...FEAST_NAMES]),
    customName,
    ...details,
    date: z.string(),
  })
  .superRefine((service, ctx) => {
    checkFields(service, ctx);
    if (!isFeast(service.name) && !daySchema.safeParse(service.date).success)
      ctx.addIssue({ code: "custom", path: ["date"], message: NO_DATE });
  })
  .transform(tidy);

export type SpecialServiceInput = z.output<typeof specialServiceSchema>;
export type SpecialServiceValues = z.input<typeof specialServiceSchema>;

const isBlank = (service: Fields) => !service.startTime && !service.endTime;

const PASSION_DAY_IDS = PASSION_WEEK_DAYS.map((d) => d.day) as [
  PassionWeekDay,
  ...PassionWeekDay[],
];

// The whole week at once. A service left without times isn't held.
export const passionWeekSchema = z.object({
  // The saved services the form was opened with, which it replaces.
  loadedIds: z.array(idSchema).max(PASSION_WEEK_SERVICES),
  services: z
    .array(
      z.object({
        name: oneOf(PASSION_WEEK_NAMES),
        customName,
        ...details,
        day: z.enum(PASSION_DAY_IDS),
      })
    )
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
