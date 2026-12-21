import { handleSchedule } from "@vercel/schedules";
import { refreshAddresses } from "@/domains/locations/refresh";

// Longer than a run allows itself (see STOP_AFTER_MS).
export const maxDuration = 60;

// Private on Vercel, like process-notifications: the schedule/v1beta trigger
// in vercel.json leaves it with no public URL. A throw is logged and recorded
// as a failed run.
export const POST = handleSchedule(async () => {
  await refreshAddresses();
});
