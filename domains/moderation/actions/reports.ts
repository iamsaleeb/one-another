"use server";

import type { ReportTarget } from "../lib/targets";
import { submitReport } from "../reports";
import {
  dismissReports,
  markReportsHandled,
  removeReported,
  restoreRemoved,
} from "../review";
import {
  removeReportedSchema,
  submitReportSchema,
  targetSchema,
} from "../validations/reports";

// Thin: parse, then hand over to the module that does it, which checks who is
// asking.

export interface ModerationActionState {
  error?: string;
}

const INVALID = { error: "Invalid input." };

export async function submitReportAction(
  input: unknown
): Promise<ModerationActionState> {
  const parsed = submitReportSchema.safeParse(input);
  return parsed.success ? submitReport(parsed.data) : INVALID;
}

async function onTarget(
  input: unknown,
  change: (target: ReportTarget) => Promise<ModerationActionState>
): Promise<ModerationActionState> {
  const parsed = targetSchema.safeParse(input);
  return parsed.success ? change(parsed.data) : INVALID;
}

export async function dismissReportsAction(
  target: unknown
): Promise<ModerationActionState> {
  return onTarget(target, dismissReports);
}

export async function markReportsHandledAction(
  target: unknown
): Promise<ModerationActionState> {
  return onTarget(target, markReportsHandled);
}

export async function restoreRemovedAction(
  target: unknown
): Promise<ModerationActionState> {
  return onTarget(target, restoreRemoved);
}

export async function removeReportedAction(
  input: unknown
): Promise<ModerationActionState> {
  const parsed = removeReportedSchema.safeParse(input);
  return parsed.success
    ? removeReported(parsed.data.target, parsed.data.reason)
    : INVALID;
}
