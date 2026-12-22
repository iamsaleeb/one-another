"use server";

import { prisma } from "@/lib/db";
import { churchSubject } from "@/domains/roles/lib/ability";
import { getAbility, getSessionUserId } from "@/domains/roles/lib/get-ability";
import { grant, removeGrant } from "@/domains/roles/access";
import {
  addToTeamSchema,
  removeFromTeamSchema,
  type AddToTeamInput,
  type RemoveFromTeamInput,
} from "@/domains/churches/validations/churches";

// A Church Admin adding people to their Church's team, or removing them.
export interface ChurchTeamActionState {
  error?: string;
  success?: string;
}

export async function addToChurchTeamAction(
  data: AddToTeamInput
): Promise<ChurchTeamActionState> {
  const actorId = await getSessionUserId();
  if (!actorId) return { error: "Unauthorised." };

  const parsed = addToTeamSchema.safeParse(data);
  if (!parsed.success)
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const { churchId, email } = parsed.data;

  // Checked before the email lookup too, so nobody else can probe which
  // emails have accounts.
  const ability = await getAbility();
  if (!ability.can("manage_people", churchSubject({ id: churchId })))
    return { error: "Unauthorised." };

  const targetUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!targetUser) return { error: "No account found with that email." };

  const result = await grant(
    { type: "CHURCH", id: churchId },
    targetUser.id,
    "CHURCH_TEAM"
  );
  if ("error" in result) return result;
  if (!result.granted)
    return { success: "They are already on this Church's team." };
  return { success: "Added to the team." };
}

export async function removeFromChurchTeamAction(
  data: RemoveFromTeamInput
): Promise<ChurchTeamActionState> {
  const parsed = removeFromTeamSchema.safeParse(data);
  if (!parsed.success) return { error: "Missing required fields." };

  const { churchId, targetUserId } = parsed.data;

  const result = await removeGrant(
    { type: "CHURCH", id: churchId },
    targetUserId
  );
  if ("error" in result) return result;
  return { success: "Removed from the team." };
}
