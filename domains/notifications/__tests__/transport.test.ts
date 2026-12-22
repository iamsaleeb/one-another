/**
 * @jest-environment node
 */
jest.mock("../queue-client", () => ({ send: jest.fn() }));
jest.mock("../fan-out", () => ({ fanOut: jest.fn() }));
jest.mock("../push-delivery", () => ({ deliverPush: jest.fn() }));

import type { MessageMetadata } from "@vercel/queue";
import { send } from "../queue-client";
import { fanOut } from "../fan-out";
import { deliverPush } from "../push-delivery";
import { consumerRetry, getTransport, TOPICS } from "../transport";

const message = {
  triggerId: "t1",
  generation: 0,
  fireAt: "2030-06-01T08:00:00.000Z",
};
// As dispatch makes it: one claim of one fireAt of one generation.
const key = "t1:0:2030-06-01T08:00:00.000Z:2030-05-31T08:00:00.000Z";

const ENV = ["VERCEL", "VERCEL_DEPLOYMENT_ID"] as const;
const original = Object.fromEntries(ENV.map((k) => [k, process.env[k]]));
beforeEach(() => {
  jest.clearAllMocks();
  for (const k of ENV) delete process.env[k];
});
afterEach(() => {
  for (const k of ENV) {
    if (original[k] === undefined) delete process.env[k];
    else process.env[k] = original[k];
  }
});

describe("on a Vercel deployment", () => {
  beforeEach(() => {
    process.env.VERCEL = "1";
    process.env.VERCEL_DEPLOYMENT_ID = "dpl_123";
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
  // `vercel env pull` writes VERCEL=1 into .env.local; that is still local.
  it("stays in-process with only the pulled VERCEL flag", async () => {
    process.env.VERCEL = "1";
    await getTransport().sendPush({ deliveryIds: ["d1"] });

    expect(deliverPush).toHaveBeenCalledWith(["d1"]);
    expect(send).not.toHaveBeenCalled();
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
