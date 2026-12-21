/**
 * @jest-environment node
 */
import { refreshAddresses } from "@/domains/locations/refresh";
import { POST } from "../route";

jest.mock("@/domains/locations/refresh", () => ({
  refreshAddresses: jest.fn(),
}));

const mockRefresh = jest.mocked(refreshAddresses);

const URL = "http://localhost/api/cron/refresh-addresses";

// What Vercel's scheduler sends
const scheduleHeaders = {
  "ce-specversion": "1.0",
  "ce-type": "com.vercel.schedule.v1beta",
  "ce-source": "test",
  "ce-id": "execution-1",
  "ce-vssscheduledat": "2026-12-21T16:00:00.000Z",
  "ce-vssscheduleid": "schedule-2",
  "ce-vssschedulename": "refresh-addresses",
  "ce-vssnamespace": "default",
  "ce-vssschedulesource": "static",
  "ce-vssexpression": "0 16 * * *",
};

beforeEach(() => {
  mockRefresh.mockReset();
});

it("refreshes addresses when the schedule fires", async () => {
  const res = await POST(
    new Request(URL, { method: "POST", headers: scheduleHeaders })
  );

  expect(res.status).toBe(200);
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});

it("rejects a request that is not a schedule run", async () => {
  const res = await POST(new Request(URL, { method: "POST" }));

  expect(res.status).toBe(400);
  expect(mockRefresh).not.toHaveBeenCalled();
});
