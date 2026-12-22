import "server-only";
import type { RetryHandler } from "@vercel/queue";
import { send } from "./queue-client";

export const TOPICS = {
  triggers: "notification-triggers",
  push: "notification-push",
} as const;

export interface TriggerMessage {
  triggerId: string;
  generation: number;
  // ISO
  fireAt: string;
}

export interface PushMessageBatch {
  deliveryIds: string[];
}

// How messages reach the consumers; tests pass a fake.
export interface Transport {
  sendTrigger(
    m: TriggerMessage,
    opts: { delaySeconds: number; idempotencyKey: string }
  ): Promise<void>;
  sendPush(m: PushMessageBatch): Promise<void>;
}

// The queue's longest retention. A message's delay may not exceed its
// retention, and the default (a day) is shorter than dispatch's six-day
// horizon; the day left over is room for retries.
const RETENTION_SECONDS = 7 * 24 * 60 * 60;

const vercelQueues: Transport = {
  async sendTrigger(m, { delaySeconds, idempotencyKey }) {
    await send(TOPICS.triggers, m, {
      delaySeconds,
      idempotencyKey,
      retentionSeconds: RETENTION_SECONDS,
    });
  },
  async sendPush(m) {
    await send(TOPICS.push, m);
  },
};

// Off Vercel (local dev, scripts) there are no Queues credentials, so the
// consumers run in-process. A delay cannot be honoured: the trigger stays
// marked and the sweeper sends it again once it is overdue. The imports are
// lazy because fan-out imports this module. Run from dispatch, this is inside
// an `after` callback, where fan-out's revalidateTag still has its request
// and is flushed when the callbacks finish.
const inline: Transport = {
  async sendTrigger(m, { delaySeconds }) {
    if (delaySeconds > 0) return;
    const { fanOut } = await import("./fan-out");
    await fanOut(m, inline);
  },
  async sendPush(m) {
    const { deliverPush } = await import("./push-delivery");
    await deliverPush(m.deliveryIds);
  },
};

// Keyed as @vercel/queue keys its own sends: on the deployment id, which only
// a deployed function has. VERCEL alone is no sign: `vercel env pull` writes
// it into .env.local.
export function getTransport(): Transport {
  return process.env.VERCEL_DEPLOYMENT_ID ? vercelQueues : inline;
}

// Both consumers' retry: backoff from 10s up to five minutes, then the
// message is dropped. Each consumer's own state (an unfired trigger, a PENDING
// delivery) is still there for the sweeper.
export const consumerRetry: RetryHandler = (_e, meta) =>
  meta.deliveryCount > 6
    ? { acknowledge: true }
    : { afterSeconds: Math.min(300, 2 ** meta.deliveryCount * 5) };
