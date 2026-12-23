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

const list = async () =>
  (await getInboxNotifications({ userId: "u-1", limit: 20 })).items;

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
      take: 21,
      select: {
        id: true,
        type: true,
        data: true,
        createdAt: true,
        readAt: true,
      },
    });
  });

  it("continues after the cursor, ties broken by id", async () => {
    mockFindMany.mockResolvedValue([]);
    await getInboxNotifications({
      userId: "u-1",
      cursor: { createdAt: "2026-01-15T10:00:00.000Z", id: "n-5" },
      limit: 20,
    });
    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "u-1",
          OR: [
            { createdAt: { lt: createdAt } },
            { createdAt, id: { lt: "n-5" } },
          ],
        },
      })
    );
  });

  it("has more when a row past the limit exists, and points past the last shown", async () => {
    mockFindMany.mockResolvedValue([
      row({ id: "n-3" }),
      row({ id: "n-2" }),
      row({ id: "n-1" }),
    ]);

    const page = await getInboxNotifications({ userId: "u-1", limit: 2 });

    expect(page.items.map((n) => n.id)).toEqual(["n-3", "n-2"]);
    expect(page.hasMore).toBe(true);
    expect(page.nextCursor).toEqual({
      createdAt: "2026-01-15T10:00:00.000Z",
      id: "n-2",
    });
  });

  it("has no more, and no cursor, on the last page", async () => {
    mockFindMany.mockResolvedValue([row()]);

    expect(await getInboxNotifications({ userId: "u-1", limit: 2 })).toEqual(
      expect.objectContaining({ hasMore: false, nextCursor: null })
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
