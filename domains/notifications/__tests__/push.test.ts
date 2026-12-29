/**
 * @jest-environment node
 */

const sendEach = jest.fn();
jest.mock("@/lib/firebase-admin", () => ({
  getFirebaseAdmin: () => ({
    messaging: { sendEachForMulticast: sendEach },
  }),
}));

import { firebaseSender } from "../push";

const message = {
  title: "Event Reminder",
  body: "Starts in 2 hours",
  data: { url: "/events/e1" },
};

beforeEach(() => jest.clearAllMocks());

describe("firebaseSender", () => {
  it("sends to installation ids", async () => {
    sendEach.mockResolvedValue({ responses: [{ success: true }] });

    await expect(firebaseSender.send(["fid-1"], message)).resolves.toEqual([
      "ok",
    ]);
    expect(sendEach).toHaveBeenCalledWith({
      fids: ["fid-1"],
      notification: { title: message.title, body: message.body },
      data: message.data,
    });
  });

  it.each([
    ["messaging/installation-id-not-registered", "stale"],
    ["messaging/internal-error", "failed"],
  ])("reports %s as %s", async (code, result) => {
    sendEach.mockResolvedValue({
      responses: [{ success: false, error: { code } }],
    });

    await expect(firebaseSender.send(["fid-1"], message)).resolves.toEqual([
      result,
    ]);
  });

  it("sends at most 500 at a time, and reports them in order", async () => {
    const fids = Array.from({ length: 501 }, (_, i) => `fid-${i}`);
    sendEach.mockImplementation((m: { fids?: string[] }) =>
      Promise.resolve({
        responses: (m.fids ?? []).map((fid) =>
          fid === "fid-500"
            ? {
                success: false,
                error: { code: "messaging/installation-id-not-registered" },
              }
            : { success: true }
        ),
      })
    );

    const results = await firebaseSender.send(fids, message);

    expect(
      sendEach.mock.calls.map(([m]: [{ fids: string[] }]) => m.fids.length)
    ).toEqual([500, 1]);
    expect(results).toHaveLength(501);
    expect(results.indexOf("stale")).toBe(500);
  });
});
