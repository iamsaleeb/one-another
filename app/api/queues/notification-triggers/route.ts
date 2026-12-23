import { handleCallback } from "@/domains/notifications/queue-client";
import { dispatchPending } from "@/domains/notifications/dispatch";
import { fanOut } from "@/domains/notifications/fan-out";
import {
  consumerRetry,
  type TriggerMessage,
} from "@/domains/notifications/transport";

export const maxDuration = 60;

// Private on Vercel: the queue/v2beta trigger in vercel.json leaves it with no
// public URL, so only the queue can call it. A throw retries the message.
export const POST = handleCallback(
  async (m: TriggerMessage) => {
    const { requeued } = await fanOut(m);
    // Came early: sent again now with a fresh delay, not at the next sweep.
    if (requeued) await dispatchPending();
  },
  { retry: consumerRetry }
);
