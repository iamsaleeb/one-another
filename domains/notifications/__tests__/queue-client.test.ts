jest.mock("@vercel/queue", () => ({
  QueueClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
    handleCallback: jest.fn(),
  })),
}));

// The region the client is made with, loading it afresh.
function regionWhenLoaded(): unknown {
  let region: unknown;
  jest.isolateModules(() => {
    jest.requireActual("../queue-client");
    const { QueueClient } = jest.requireMock("@vercel/queue");
    region = QueueClient.mock.calls.at(-1)?.[0]?.region;
  });
  return region;
}

describe("the queue client", () => {
  const saved = process.env.VERCEL_REGION;

  afterEach(() => {
    if (saved === undefined) delete process.env.VERCEL_REGION;
    else process.env.VERCEL_REGION = saved;
  });

  it("names a region while the app builds, so @vercel/queue doesn't warn", () => {
    delete process.env.VERCEL_REGION;

    expect(regionWhenLoaded()).toBe("iad1");
  });

  it("uses the deployed function's region", () => {
    process.env.VERCEL_REGION = "syd1";

    expect(regionWhenLoaded()).toBe("syd1");
  });
});
