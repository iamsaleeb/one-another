import "server-only";
import { send } from "@vercel/queue";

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

export function getTransport(): Transport {
  return vercelQueues;
}
