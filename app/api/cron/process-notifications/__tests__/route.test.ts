/**
 * @jest-environment node
 */
import { processNotifications } from "@/domains/notifications/process";
import { POST } from "../route";

jest.mock("@/domains/notifications/process", () => ({
  processNotifications: jest.fn(),
}));

const mockProcess = jest.mocked(processNotifications);

const URL = "http://localhost/api/cron/process-notifications";

// What Vercel's scheduler sends
const scheduleHeaders = {
  "ce-specversion": "1.0",
  "ce-type": "com.vercel.schedule.v1beta",
  "ce-source": "test",
  "ce-id": "execution-1",
  "ce-vssscheduledat": "2026-12-21T00:00:00.000Z",
  "ce-vssscheduleid": "schedule-1",
  "ce-vssschedulename": "process-notifications",
  "ce-vssnamespace": "default",
  "ce-vssschedulesource": "static",
  "ce-vssexpression": "0 0 * * *",
};

beforeEach(() => {
  mockProcess.mockReset().mockResolvedValue({ processed: 0, failed: 0 });
});

it("processes notifications when the schedule fires", async () => {
  const res = await POST(
    new Request(URL, { method: "POST", headers: scheduleHeaders })
  );

  expect(res.status).toBe(200);
  expect(mockProcess).toHaveBeenCalledTimes(1);
});

it("rejects a request that is not a schedule run", async () => {
  const res = await POST(new Request(URL, { method: "POST" }));

  expect(res.status).toBe(400);
  expect(mockProcess).not.toHaveBeenCalled();
});

it("fails the run when processing throws", async () => {
  mockProcess.mockRejectedValue(new Error("database down"));

  await expect(
    POST(new Request(URL, { method: "POST", headers: scheduleHeaders }))
  ).rejects.toThrow("database down");
});
