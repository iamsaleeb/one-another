import { handleCallback } from "@/domains/notifications/queue-client";
import { deliverPush } from "@/domains/notifications/push-delivery";
import {
  consumerRetry,
  type PushMessageBatch,
} from "@/domains/notifications/transport";

// Shorter than the push lease, so a run never outlives its claims.
export const maxDuration = 60;

// Private on Vercel: the queue/v2beta trigger in vercel.json leaves it with no
// public URL, so only the queue can call it. Throwing retries the whole batch;
// the pushes already sent are no longer PENDING, so only the rest go again.
export const POST = handleCallback(
  async (m: PushMessageBatch) => {
    const r = await deliverPush(m.deliveryIds);
    if (r.retry > 0) throw new Error(`${r.retry} pushes to retry`);
  },
  { retry: consumerRetry }
);
