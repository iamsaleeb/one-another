"use server";

import { redirect } from "next/navigation";
import { idSchema } from "@/lib/validations/id";
import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import {
  createSeriesSchema,
  updateSeriesSchema,
  type CreateSeriesInput,
  type UpdateSeriesInput,
} from "../validations/series";
import {
  createSeries,
  saveSeries,
  deleteSeries,
  followSeries,
  unfollowSeries,
} from "../lifecycle";
import type { ActionResult } from "@/lib/types/action";
import { MANAGE_ROUTES } from "@/lib/manage-routes";

export async function createSeriesAction(
  data: CreateSeriesInput
): Promise<ActionResult> {
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const parsed = createSeriesSchema.safeParse(data);
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const result = await createSeries(parsed.data);
  if ("error" in result || "fieldErrors" in result) return result;

  redirect(`/series/${result.id}`);
}

export async function updateSeriesAction(
  id: string,
  data: UpdateSeriesInput
): Promise<ActionResult> {
  idSchema.parse(id);
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const parsed = updateSeriesSchema.safeParse(data);
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const result = await saveSeries(id, parsed.data);
  if ("error" in result || "fieldErrors" in result) return result;

  redirect(`/series/${id}`);
}

export interface FollowSeriesState {
  error?: string;
}

export async function followSeriesAction(
  seriesId: string
): Promise<FollowSeriesState> {
  idSchema.parse(seriesId);
  return followSeries(seriesId);
}

export async function unfollowSeriesAction(
  seriesId: string
): Promise<FollowSeriesState> {
  idSchema.parse(seriesId);
  return unfollowSeries(seriesId);
}

export async function deleteSeriesAction(id: string): Promise<void> {
  idSchema.parse(id);
  if (!(await getSessionUserId())) redirect("/");

  const result = await deleteSeries(id);
  if ("error" in result) redirect(MANAGE_ROUTES.events);

  redirect(MANAGE_ROUTES.events);
}
