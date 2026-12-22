/**
 * @jest-environment node
 */
jest.mock("@vercel/queue", () => ({ send: jest.fn() }));
jest.mock("../fan-out", () => ({ fanOut: jest.fn() }));
jest.mock("../push-delivery", () => ({ deliverPush: jest.fn() }));

import { send, type MessageMetadata } from "@vercel/queue";
import { fanOut } from "../fan-out";
import { deliverPush } from "../push-delivery";
import { consumerRetry, getTransport, TOPICS } from "../transport";

const message = {
  triggerId: "t1",
  generation: 0,
  fireAt: "2030-06-01T08:00:00.000Z",
};
const key = "t1:0:2030-06-01T08:00:00.000Z";

const original = process.env.VERCEL;
beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  if (original === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = original;
});

describe("on Vercel", () => {
  beforeEach(() => {
    process.env.VERCEL = "1";
  });

  it("sends through Vercel Queues", async () => {
    const transport = getTransport();
    await transport.sendTrigger(message, {
      delaySeconds: 60,
      idempotencyKey: key,
    });
    await transport.sendPush({ deliveryIds: ["d1"] });

    expect(send).toHaveBeenCalledWith(TOPICS.triggers, message, {
      delaySeconds: 60,
      idempotencyKey: key,
      retentionSeconds: 7 * 24 * 60 * 60,
    });
    expect(send).toHaveBeenCalledWith(TOPICS.push, { deliveryIds: ["d1"] });
    expect(fanOut).not.toHaveBeenCalled();
    expect(deliverPush).not.toHaveBeenCalled();
  });
});

describe("off Vercel", () => {
  beforeEach(() => {
    delete process.env.VERCEL;
  });

  it("fans out a due trigger in-process, pushing the same way", async () => {
    const transport = getTransport();
    await transport.sendTrigger(message, {
      delaySeconds: 0,
      idempotencyKey: key,
    });

    expect(fanOut).toHaveBeenCalledWith(message, transport);
    expect(send).not.toHaveBeenCalled();
  });

  it("leaves a delayed trigger for the sweeper", async () => {
    await getTransport().sendTrigger(message, {
      delaySeconds: 60,
      idempotencyKey: key,
    });

    expect(fanOut).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("delivers pushes in-process", async () => {
    await getTransport().sendPush({ deliveryIds: ["d1", "d2"] });

    expect(deliverPush).toHaveBeenCalledWith(["d1", "d2"]);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("consumerRetry", () => {
  const retry = (deliveryCount: number) =>
    consumerRetry(new Error("x"), { deliveryCount } as MessageMetadata);

  it("backs off exponentially, at most five minutes", () => {
    expect([1, 2, 3, 5, 6].map(retry)).toEqual([
      { afterSeconds: 10 },
      { afterSeconds: 20 },
      { afterSeconds: 40 },
      { afterSeconds: 160 },
      { afterSeconds: 300 },
    ]);
  });

  it("gives up after the sixth delivery", () => {
    expect(retry(7)).toEqual({ acknowledge: true });
  });
});
