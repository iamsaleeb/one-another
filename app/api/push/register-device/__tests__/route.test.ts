/**
 * @jest-environment node
 */

jest.mock("@/auth", () => ({ auth: jest.fn() }));
jest.mock("@/lib/db", () => ({
  prisma: { pushDevice: { upsert: jest.fn() } },
}));

import { NextRequest } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { POST } from "../route";

const mockAuth = auth as jest.Mock;
const mockUpsert = prisma.pushDevice.upsert as jest.Mock;

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/push/register-device", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUpsert.mockResolvedValue({});
});

describe("POST /api/push/register-device", () => {
  it("returns 401 when there is no session", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await POST(makeRequest({ fid: "fid", platform: "android" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 for malformed JSON", async () => {
    const req = new NextRequest("http://localhost/api/push/register-device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not valid json",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("Invalid JSON");
  });

  it("returns 400 when the FID is missing", async () => {
    const res = await POST(makeRequest({ platform: "android" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when the FID is too long to be one", async () => {
    const res = await POST(
      makeRequest({ fid: "f".repeat(513), platform: "android" })
    );
    expect(res.status).toBe(400);
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it("returns 400 when platform is invalid", async () => {
    const res = await POST(makeRequest({ fid: "fid", platform: "web" }));
    expect(res.status).toBe(400);
  });

  it("upserts the device and returns 200 for a valid android request", async () => {
    const res = await POST(
      makeRequest({ fid: "fid-android", platform: "android" })
    );
    expect(res.status).toBe(200);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { fid: "fid-android" },
        create: expect.objectContaining({
          fid: "fid-android",
          platform: "android",
          userId: "user-1",
        }),
      })
    );
  });

  it("upserts the device and returns 200 for a valid ios request", async () => {
    const res = await POST(makeRequest({ fid: "fid-ios", platform: "ios" }));
    expect(res.status).toBe(200);
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { fid: "fid-ios" },
        create: expect.objectContaining({
          fid: "fid-ios",
          platform: "ios",
          userId: "user-1",
        }),
      })
    );
  });
});
