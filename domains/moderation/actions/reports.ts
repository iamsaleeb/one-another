"use server";

import { submitReport } from "../reports";
import { submitReportSchema } from "../validations/reports";

// Thin: parse, then hand over to the module that does it.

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
