"use server";

import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import type { SaveResult } from "../types";
import { idSchema } from "@/lib/validations/id";
import {
  cancelFeastDate,
  cancelWeeklyDate,
  createDatedService,
  createFeastService,
  createWeeklyService,
  deleteDatedService,
  deleteFeastService,
  deleteWeeklyService,
  restoreFeastDate,
  restoreWeeklyDate,
  saveDatedService,
  saveFeastService,
  savePassionWeek,
  saveWeeklyService,
} from "../lifecycle";
import {
  datedServiceSchema,
  daySchema,
  feastServiceSchema,
  passionWeekSchema,
  weeklyServiceSchema,
  type DatedServiceValues,
  type FeastServiceValues,
  type PassionWeekValues,
  type WeeklyServiceValues,
} from "../validations/services";

// The forms go back to the list themselves, so nothing here redirects.

// Checks what a form sent, then saves it.
async function submit<S extends z.ZodType>(
  id: string,
  schema: S,
  data: unknown,
  save: (id: string, input: z.output<S>) => Promise<SaveResult>
): Promise<SaveResult> {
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
): Promise<SaveResult> {
  return submit(churchId, weeklyServiceSchema, data, createWeeklyService);
}

export async function saveWeeklyServiceAction(
  id: string,
  data: WeeklyServiceValues
): Promise<SaveResult> {
  return submit(id, weeklyServiceSchema, data, saveWeeklyService);
}

export async function deleteWeeklyServiceAction(
  id: string
): Promise<SaveResult> {
  idSchema.parse(id);
  return deleteWeeklyService(id);
}

export async function cancelWeeklyDateAction(
  id: string,
  date: string
): Promise<SaveResult> {
  return cancelWeeklyDate(idSchema.parse(id), daySchema.parse(date));
}

export async function restoreWeeklyDateAction(
  id: string,
  date: string
): Promise<SaveResult> {
  return restoreWeeklyDate(idSchema.parse(id), daySchema.parse(date));
}

export async function createFeastServiceAction(
  churchId: string,
  data: FeastServiceValues
): Promise<SaveResult> {
  return submit(churchId, feastServiceSchema, data, createFeastService);
}

export async function saveFeastServiceAction(
  id: string,
  data: FeastServiceValues
): Promise<SaveResult> {
  return submit(id, feastServiceSchema, data, saveFeastService);
}

export async function deleteFeastServiceAction(
  id: string
): Promise<SaveResult> {
  idSchema.parse(id);
  return deleteFeastService(id);
}

export async function cancelFeastDateAction(
  id: string,
  date: string
): Promise<SaveResult> {
  return cancelFeastDate(idSchema.parse(id), daySchema.parse(date));
}

export async function restoreFeastDateAction(
  id: string,
  date: string
): Promise<SaveResult> {
  return restoreFeastDate(idSchema.parse(id), daySchema.parse(date));
}

export async function createDatedServiceAction(
  churchId: string,
  data: DatedServiceValues
): Promise<SaveResult> {
  return submit(churchId, datedServiceSchema, data, createDatedService);
}

export async function saveDatedServiceAction(
  id: string,
  data: DatedServiceValues
): Promise<SaveResult> {
  return submit(id, datedServiceSchema, data, saveDatedService);
}

export async function deleteDatedServiceAction(
  id: string
): Promise<SaveResult> {
  idSchema.parse(id);
  return deleteDatedService(id);
}

export async function savePassionWeekAction(
  churchId: string,
  data: PassionWeekValues
): Promise<SaveResult> {
  return submit(churchId, passionWeekSchema, data, savePassionWeek);
}
