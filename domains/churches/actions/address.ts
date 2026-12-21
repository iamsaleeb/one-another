"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionUserId } from "@/domains/roles/lib/get-ability";
import type { ActionResult } from "@/lib/types/action";
import { saveChurchAddress } from "../lifecycle";
import {
  churchAddressSchema,
  type ChurchAddressInput,
} from "../validations/churches";

export async function saveChurchAddressAction(
  churchId: string,
  data: ChurchAddressInput
): Promise<ActionResult> {
  if (!(await getSessionUserId())) return { error: "Unauthorised." };

  const parsed = churchAddressSchema.safeParse(data);
  if (!parsed.success)
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };

  const result = await saveChurchAddress(churchId, parsed.data.address.id);
  if ("error" in result || "fieldErrors" in result) return result;

  redirect(`/churches/${churchId}`);
}
