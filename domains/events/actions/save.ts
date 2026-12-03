"use server";

import { saveEventForUser, unsaveEventForUser } from "../lifecycle";

export interface SaveEventState {
  error?: string;
}

export async function saveEventAction(
  eventId: string
): Promise<SaveEventState> {
  const result = await saveEventForUser(eventId);
  return "error" in result ? { error: result.error } : {};
}

export async function unsaveEventAction(
  eventId: string
): Promise<SaveEventState> {
  const result = await unsaveEventForUser(eventId);
  return "error" in result ? { error: result.error } : {};
}
