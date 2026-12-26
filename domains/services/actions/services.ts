"use server";

import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import type { ActionResult } from "@/lib/types/action";
import { idSchema } from "@/lib/validations/id";
import {
  cancelWeeklyDate,
  createDatedServices,
  createWeeklyService,
  deleteDatedService,
  deleteWeeklyService,
  restoreWeeklyDate,
  saveDatedService,
  savePassionWeek,
  saveWeeklyService,
} from "../lifecycle";
import {
  datedServiceSchema,
  daySchema,
  passionWeekSchema,
  weeklyServiceSchema,
  type DatedServiceValues,
  type PassionWeekValues,
  type WeeklyServiceValues,
} from "../validations/services";

// The forms go back to the list themselves, so nothing here redirects.

// Checks what a form sent, then saves it.
async function submit<S extends z.ZodType>(
  id: string,
  schema: S,
  data: unknown,
  save: (id: string, input: z.output<S>) => Promise<ActionResult>
): Promise<ActionResult> {
  idSchema.parse(id);
  if (!(await getSessionUserId())) return { error: "Unauthorised." };
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const { fieldErrors } = z.flattenError(parsed.error);
    return { fieldErrors: fieldErrors as Record<string, string[]> };
  }
  return save(id, parsed.data);
}

export async function createWeeklyServiceAction(
  churchId: string,
  data: WeeklyServiceValues
): Promise<ActionResult> {
  return submit(churchId, weeklyServiceSchema, data, createWeeklyService);
}

export async function saveWeeklyServiceAction(
  id: string,
  data: WeeklyServiceValues
): Promise<ActionResult> {
  return submit(id, weeklyServiceSchema, data, saveWeeklyService);
}

export async function deleteWeeklyServiceAction(
  id: string
): Promise<ActionResult> {
  idSchema.parse(id);
  return deleteWeeklyService(id);
}

export async function cancelWeeklyDateAction(
  id: string,
  date: string
): Promise<ActionResult> {
  return cancelWeeklyDate(idSchema.parse(id), daySchema.parse(date));
}

export async function restoreWeeklyDateAction(
  id: string,
  date: string
): Promise<ActionResult> {
  return restoreWeeklyDate(idSchema.parse(id), daySchema.parse(date));
}

export async function createDatedServicesAction(
  churchId: string,
  data: DatedServiceValues
): Promise<ActionResult> {
  return submit(churchId, datedServiceSchema, data, createDatedServices);
}

export async function saveDatedServiceAction(
  id: string,
  data: DatedServiceValues
): Promise<ActionResult> {
  return submit(id, datedServiceSchema, data, saveDatedService);
}

export async function deleteDatedServiceAction(
  id: string
): Promise<ActionResult> {
  idSchema.parse(id);
  return deleteDatedService(id);
}

export async function savePassionWeekAction(
  churchId: string,
  data: PassionWeekValues
): Promise<ActionResult> {
  return submit(churchId, passionWeekSchema, data, savePassionWeek);
}
