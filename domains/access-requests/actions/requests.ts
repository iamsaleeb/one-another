"use server";

import {
  cancelAccessRequest,
  removeGrant,
  requestAccess,
  revokeAccess,
  reviewAccessRequest,
} from "@/domains/roles/access";
import {
  SubmitRequestSchema,
  ReviewRequestSchema,
  CancelRequestSchema,
  RevokeAccessSchema,
  RemovePersonSchema,
} from "../validations/requests";
import type { AccessRequestActionState } from "../lib/types";

// Thin: parse, then hand the change to the Grant module (domains/roles/access).

export async function submitRequestAction(
  input: unknown
): Promise<AccessRequestActionState> {
  const parsed = SubmitRequestSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input." };

  const { resourceType, resourceId, message } = parsed.data;
  return requestAccess({ type: resourceType, id: resourceId }, message);
}

export async function reviewRequestAction(
  input: unknown
): Promise<AccessRequestActionState> {
  const parsed = ReviewRequestSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input." };

  const { requestId, decision, role } = parsed.data;
  return reviewAccessRequest(requestId, decision, { role });
}

export async function cancelRequestAction(
  input: unknown
): Promise<AccessRequestActionState> {
  const parsed = CancelRequestSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input." };

  return cancelAccessRequest(parsed.data.requestId);
}

export async function revokeAccessAction(
  input: unknown
): Promise<AccessRequestActionState> {
  const parsed = RevokeAccessSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input." };

  return revokeAccess(parsed.data.requestId);
}

export async function removePersonAction(
  input: unknown
): Promise<AccessRequestActionState> {
  const parsed = RemovePersonSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid input." };

  const { resourceType, resourceId, userId } = parsed.data;
  return removeGrant({ type: resourceType, id: resourceId }, userId);
}
