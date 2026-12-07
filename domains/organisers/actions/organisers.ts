"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import {
  createOrganiserSchema,
  organiserSchema,
  type CreateOrganiserInput,
  type OrganiserInput,
} from "../validations/organisers";
import { createOrganiser, deleteOrganiser, saveOrganiser } from "../lifecycle";
import type { ActionResult } from "@/lib/types/action";

export async function createOrganiserAction(
  data: CreateOrganiserInput
): Promise<ActionResult> {
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const parsed = createOrganiserSchema.safeParse(data);
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const result = await createOrganiser(parsed.data);
  if ("error" in result || "fieldErrors" in result) return result;

  redirect(`/organisers/${result.id}`);
}

export async function updateOrganiserAction(
  id: string,
  data: OrganiserInput
): Promise<ActionResult> {
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const parsed = organiserSchema.safeParse(data);
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const result = await saveOrganiser(id, parsed.data);
  if ("error" in result || "fieldErrors" in result) return result;

  redirect(`/organisers/${id}`);
}

// Back to its Church, which now hosts what the Organiser did.
export async function deleteOrganiserAction(
  id: string,
  churchId: string
): Promise<ActionResult> {
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const result = await deleteOrganiser(id);
  if ("error" in result) return result;

  redirect(`/churches/${churchId}`);
}
