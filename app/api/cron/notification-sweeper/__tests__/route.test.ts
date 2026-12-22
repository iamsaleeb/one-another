/**
 * @jest-environment node
 */
import { sweep } from "@/domains/notifications/sweep";
import { POST } from "../route";

jest.mock("@/domains/notifications/sweep", () => ({ sweep: jest.fn() }));

const mockSweep = jest.mocked(sweep);

const URL = "http://localhost/api/cron/notification-sweeper";

// What Vercel's scheduler sends
const scheduleHeaders = {
  "ce-specversion": "1.0",
  "ce-type": "com.vercel.schedule.v1beta",
  "ce-source": "test",
  "ce-id": "execution-1",
  "ce-vssscheduledat": "2026-12-21T00:00:00.000Z",
  "ce-vssscheduleid": "schedule-1",
  "ce-vssschedulename": "notification-sweeper",
  "ce-vssnamespace": "default",
  "ce-vssschedulesource": "static",
  "ce-vssexpression": "*/15 * * * *",
};

beforeEach(() => {
  mockSweep
    .mockReset()
    .mockResolvedValue({ redispatched: 0, dispatched: 0, repushed: 0 });
});

it("sweeps when the schedule fires", async () => {
  const res = await POST(
    new Request(URL, { method: "POST", headers: scheduleHeaders })
  );

  expect(res.status).toBe(200);
  expect(mockSweep).toHaveBeenCalledTimes(1);
});

it("rejects a request that is not a schedule run", async () => {
  const res = await POST(new Request(URL, { method: "POST" }));

  expect(res.status).toBe(400);
  expect(mockSweep).not.toHaveBeenCalled();
});

it("fails the run when the sweep throws", async () => {
  mockSweep.mockRejectedValue(new Error("database down"));

  await expect(
    POST(new Request(URL, { method: "POST", headers: scheduleHeaders }))
  ).rejects.toThrow("database down");
});
