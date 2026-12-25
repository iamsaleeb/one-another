"use server";

import { saveEventForUser, unsaveEventForUser } from "../lifecycle";
import { idSchema } from "@/lib/validations/id";

export interface SaveEventState {
  error?: string;
}

export async function saveEventAction(
  eventId: string
): Promise<SaveEventState> {
  idSchema.parse(eventId);
  const result = await saveEventForUser(eventId);
  return "error" in result ? { error: result.error } : {};
}

export async function unsaveEventAction(
  eventId: string
): Promise<SaveEventState> {
  idSchema.parse(eventId);
  const result = await unsaveEventForUser(eventId);
  return "error" in result ? { error: result.error } : {};
}
