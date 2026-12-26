import type { ActionResult } from "@/lib/types/action";

export interface SaveResult extends ActionResult {
  // The form no longer matches what is saved, and has to be loaded again.
  stale?: boolean;
}
