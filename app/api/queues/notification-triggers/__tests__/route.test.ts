/**
 * @jest-environment node
 */
import type { MessageMetadata } from "@vercel/queue";
import { handleCallback } from "@/domains/notifications/queue-client";
import { dispatchPending } from "@/domains/notifications/dispatch";
import { fanOut } from "@/domains/notifications/fan-out";
import { consumerRetry } from "@/domains/notifications/transport";
import { POST } from "../route";

// The route is the handler itself, so a test calls it with a message.
jest.mock("@/domains/notifications/queue-client", () => ({
  handleCallback: jest.fn((handler: unknown) => handler),
}));
jest.mock("@/domains/notifications/fan-out", () => ({ fanOut: jest.fn() }));
jest.mock("@/domains/notifications/dispatch", () => ({
  dispatchPending: jest.fn(),
}));
jest.mock("@/domains/notifications/transport", () => ({
  consumerRetry: jest.fn(),
}));

const mockFanOut = jest.mocked(fanOut);
const mockDispatch = jest.mocked(dispatchPending);
const handler = POST as unknown as (
  m: unknown,
  meta: MessageMetadata
) => Promise<void>;
const meta = { deliveryCount: 1 } as MessageMetadata;
const message = {
  triggerId: "t1",
  generation: 0,
  fireAt: "2030-06-01T08:00:00.000Z",
};

beforeEach(() => {
  mockFanOut.mockReset();
  mockDispatch.mockReset().mockResolvedValue({ dispatched: 1 });
});

it("retries with the shared policy", () => {
  expect(handleCallback).toHaveBeenCalledWith(expect.any(Function), {
    retry: consumerRetry,
  });
});

it("fans out the trigger", async () => {
  mockFanOut.mockResolvedValue({ notified: 3 });

  await handler(message, meta);

  expect(mockFanOut).toHaveBeenCalledWith(message);
  expect(mockDispatch).not.toHaveBeenCalled();
});

it("sends again at once a trigger that came early", async () => {
  mockFanOut.mockResolvedValue({ notified: 0, requeued: true });

  await handler(message, meta);

  expect(mockDispatch).toHaveBeenCalledTimes(1);
});

it("fails the message when fan-out throws", async () => {
  mockFanOut.mockRejectedValue(new Error("database down"));

  await expect(handler(message, meta)).rejects.toThrow("database down");
});
