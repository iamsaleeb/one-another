"use server";

import { prisma } from "@/lib/db";
import { churchSubject } from "@/domains/roles/lib/ability";
import { getAbility, getSessionUserId } from "@/domains/roles/lib/get-ability";
import { grant, removeGrant } from "@/domains/roles/access";
import { MANAGE_HELPERS } from "@/domains/access-requests/lib/constants";
import {
  addEventManagerSchema,
  removeEventManagerSchema,
  type AddEventManagerInput,
  type RemoveEventManagerInput,
} from "@/domains/churches/validations/churches";

// A Church admin adding or removing the Event managers of their Church.
export interface EventManagerActionState {
  error?: string;
  success?: string;
}

export async function addEventManagerToChurchAction(
  data: AddEventManagerInput
): Promise<EventManagerActionState> {
  const actorId = await getSessionUserId();
  if (!actorId) return { error: "Unauthorised." };

  const parsed = addEventManagerSchema.safeParse(data);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const { churchId, email } = parsed.data;

  // Checked before the email lookup too, so nobody else can probe which
  // emails have accounts.
  const ability = await getAbility();
  if (!ability.can(MANAGE_HELPERS.CHURCH, churchSubject({ id: churchId })))
    return { error: "Unauthorised." };

  const targetUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!targetUser) return { error: "No account found with that email." };

  const result = await grant(
    { type: "CHURCH", id: churchId },
    targetUser.id,
    "CHURCH_EVENT_MANAGER"
  );
  if ("error" in result) return result;
  if (!result.granted)
    return { success: "User is already an event manager for this church." };
  return { success: "Event manager added successfully." };
}

export async function removeEventManagerFromChurchAction(
  data: RemoveEventManagerInput
): Promise<EventManagerActionState> {
  const parsed = removeEventManagerSchema.safeParse(data);
  if (!parsed.success) return { error: "Missing required fields." };

  const { churchId, targetUserId } = parsed.data;

  const result = await removeGrant(
    { type: "CHURCH", id: churchId },
    targetUserId
  );
  if ("error" in result) return result;
  return { success: "Event manager removed." };
}
