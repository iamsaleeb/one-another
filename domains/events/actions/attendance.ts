"use server";

import {
  registrationFormSchema,
  type RegistrationFormValues,
} from "../validations/event";
import { idSchema } from "@/lib/validations/id";
import { attendEvent, unattendEvent } from "../lifecycle";
import type { ResponseInput } from "../questions/validations";

export interface UnregisterEventState {
  error?: string;
}

export interface RegisterEventState {
  success?: boolean;
  error?: string;
}

export async function unattendEventAction(
  eventId: string
): Promise<UnregisterEventState> {
  idSchema.parse(eventId);
  const result = await unattendEvent(eventId);
  return "error" in result ? { error: result.error } : {};
}

export async function registerEventAction(
  eventId: string,
  data: RegistrationFormValues
): Promise<RegisterEventState> {
  idSchema.parse(eventId);
  const parsed = registrationFormSchema.safeParse(data);
  if (!parsed.success) return { error: "Invalid registration data." };

  const responses: ResponseInput[] = Object.entries(
    parsed.data.responses ?? {}
  ).map(([questionId, { answer, fileUrl }]) => ({
    questionId,
    answer: answer?.trim() || null,
    fileUrl: fileUrl ?? null,
  }));

  const result = await attendEvent(eventId, {
    selectedDays: parsed.data.selectedDays,
    responses,
  });
  return "error" in result ? { error: result.error } : { success: true };
}
