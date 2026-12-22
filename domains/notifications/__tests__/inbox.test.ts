jest.mock("@/lib/db", () => ({
  prisma: {
    notification: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  getInboxNotifications,
  markNotificationsRead,
} from "@/domains/notifications/inbox";

// What fan-out to inbox does end to end is in inbox.db.test.ts.
const mockFindMany = prisma.notification.findMany as jest.Mock;
const mockUpdateMany = prisma.notification.updateMany as jest.Mock;

const createdAt = new Date("2026-01-15T10:00:00.000Z");
const row = (over: object = {}) => ({
  id: "n-1",
  type: "EVENT_CANCELLED",
  data: { eventId: "e1", eventTitle: "Sunday Worship" },
  createdAt,
  readAt: null,
  ...over,
});

const list = () =>
  getInboxNotifications({ userId: "u-1", page: 1, pageSize: 20 });

beforeEach(() => {
  jest.clearAllMocks();
});

describe("getInboxNotifications", () => {
  it("fetches the user's notifications, newest first", async () => {
    mockFindMany.mockResolvedValue([]);

    await list();

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { userId: "u-1" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: 0,
      take: 20,
      select: {
        id: true,
        type: true,
        data: true,
        createdAt: true,
        readAt: true,
      },
    });
  });

  it("paginates page 2 with skip=20", async () => {
    mockFindMany.mockResolvedValue([]);
    await getInboxNotifications({ userId: "u-1", page: 2, pageSize: 20 });
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 20 })
    );
  });

  it("renders each row from its snapshot, linking by url only", async () => {
    mockFindMany.mockResolvedValue([
      row({ readAt: new Date("2026-01-15T11:00:00.000Z") }),
    ]);

    expect(await list()).toEqual([
      {
        id: "n-1",
        type: "EVENT_CANCELLED",
        title: "Event Cancelled",
        body: "Sunday Worship has been cancelled",
        data: { url: "/events/e1" },
        sentAt: "2026-01-15T10:00:00.000Z",
        readAt: "2026-01-15T11:00:00.000Z",
      },
    ]);
  });

  it("serializes null readAt as null", async () => {
    mockFindMany.mockResolvedValue([row()]);

    expect((await list())[0].readAt).toBeNull();
  });

  it("skips and logs a row whose snapshot does not parse", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    mockFindMany.mockResolvedValue([
      row({ id: "bad", data: { eventId: "e1" } }),
      row(),
    ]);

    expect((await list()).map((n) => n.id)).toEqual(["n-1"]);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("bad"));
  });
});

describe("markNotificationsRead", () => {
  it("sets readAt on all the user's unread notifications", async () => {
    mockUpdateMany.mockResolvedValue({ count: 4 });

    await markNotificationsRead("u-1");

    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { userId: "u-1", readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });
});
