import { handleSchedule } from "@vercel/schedules";
import { sweep } from "@/domains/notifications/sweep";

export const maxDuration = 60;

// Private on Vercel: the schedule/v1beta trigger in vercel.json leaves it with
// no public URL, so only the scheduler can call it and it needs no secret.
// A throw is logged and recorded as a failed run.
export const POST = handleSchedule(async () => {
  await sweep();
});
