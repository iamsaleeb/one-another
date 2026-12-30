import { unstable_rethrow } from "next/navigation";
import type { ActionResult } from "@/lib/types/action";

export const UNREACHED = "Check your connection and try again.";

// For a server action's `catch`: the request never got an answer, which its
// form shows like any other error, keeping what was entered.
export function unreached(error: unknown): ActionResult {
  // A redirect, such as to sign in, also arrives as an error.
  unstable_rethrow(error);
  return { error: UNREACHED };
}
