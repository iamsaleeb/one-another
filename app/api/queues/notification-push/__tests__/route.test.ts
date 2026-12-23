/**
 * @jest-environment node
 */
import type { MessageMetadata } from "@vercel/queue";
import { handleCallback } from "@/domains/notifications/queue-client";
import { deliverPush } from "@/domains/notifications/push-delivery";
import { consumerRetry } from "@/domains/notifications/transport";
import { POST } from "../route";

// The route is the handler itself, so a test calls it with a message.
jest.mock("@/domains/notifications/queue-client", () => ({
  handleCallback: jest.fn((handler: unknown) => handler),
}));
jest.mock("@/domains/notifications/push-delivery", () => ({
  deliverPush: jest.fn(),
}));
jest.mock("@/domains/notifications/transport", () => ({
  consumerRetry: jest.fn(),
}));

const mockDeliver = jest.mocked(deliverPush);
const handler = POST as unknown as (
  m: { deliveryIds: string[] },
  meta: MessageMetadata
) => Promise<void>;
const meta = { deliveryCount: 1 } as MessageMetadata;
const counts = { sent: 0, skipped: 0, retry: 0, failed: 0 };

it("retries with the shared policy", () => {
  expect(handleCallback).toHaveBeenCalledWith(expect.any(Function), {
    retry: consumerRetry,
  });
});

it("delivers the batch", async () => {
  mockDeliver.mockResolvedValue({ ...counts, sent: 2 });

  await handler({ deliveryIds: ["d1", "d2"] }, meta);

  expect(mockDeliver).toHaveBeenCalledWith(["d1", "d2"]);
});

it("fails the message when a push is left to retry", async () => {
  mockDeliver.mockResolvedValue({ ...counts, sent: 1, retry: 2 });

  await expect(handler({ deliveryIds: ["d1"] }, meta)).rejects.toThrow(
    "2 pushes to retry"
  );
});
