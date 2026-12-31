import { z } from "zod";
import { LIMITS, text } from "./limits";

// Calling off an Event or a Series, which its Audience is told the reason of.
export const cancelSchema = z.object({
  reason: text(LIMITS.message).min(1, "Give attendees a reason"),
});
export type CancelInput = z.infer<typeof cancelSchema>;
