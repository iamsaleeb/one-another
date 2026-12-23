jest.mock("next/cache", () => ({
  updateTag: jest.fn(),
  revalidatePath: jest.fn(),
  cacheTag: jest.fn(),
  cacheLife: jest.fn(),
}));

jest.mock("@/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/db", () => {
  const prisma = {
    notificationPreference: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  return { prisma };
});

jest.mock("@/domains/notifications/inbox", () => ({
  INBOX_PAGE_SIZE: 20,
  getInboxNotifications: jest.fn(),
  markNotificationsRead: jest.fn(),
}));

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { updateTag, revalidatePath } from "next/cache";
import {
  getInboxNotifications,
  markNotificationsRead,
} from "@/domains/notifications/inbox";
import {
  getNotificationPreferencesAction,
  updateNotificationPreferenceAction,
  markReadAction,
  loadMoreNotificationsAction,
} from "@/domains/notifications/actions/notifications";
import { REGISTRY } from "@/domains/notifications/registry";

const mockAuth = auth as jest.Mock;
const mockPrefFindMany = prisma.notificationPreference.findMany as jest.Mock;
const mockPrefUpsert = prisma.notificationPreference.upsert as jest.Mock;
const mockPrefDeleteMany = prisma.notificationPreference
  .deleteMany as jest.Mock;
const mockUpdateTag = updateTag as jest.Mock;
const mockRevalidatePath = revalidatePath as jest.Mock;
const mockMarkNotificationsRead = markNotificationsRead as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockPrefUpsert.mockResolvedValue({});
  mockPrefDeleteMany.mockResolvedValue({ count: 0 });
});

describe("getNotificationPreferencesAction", () => {
  it("returns defaults for all types when no preferences are stored", async () => {
    mockPrefFindMany.mockResolvedValue([]);

    const prefs = await getNotificationPreferencesAction();

    expect(prefs.EVENT_REMINDER.enabled).toBe(true);
    expect(prefs.EVENT_REMINDER.config?.hoursBeforeEvent).toBe(2);
    expect(prefs.NEW_SERIES_SESSION.enabled).toBe(true);
    expect(prefs.NEW_SERIES_SESSION.config).toBeUndefined();
    expect(prefs.EVENT_CANCELLED.enabled).toBe(true);
  });

  it("merges stored preferences over defaults", async () => {
    mockPrefFindMany.mockResolvedValue([
      {
        type: "EVENT_REMINDER",
        enabled: false,
        config: { hoursBeforeEvent: 4 },
      },
      { type: "NEW_SERIES_SESSION", enabled: false, config: null },
    ]);

    const prefs = await getNotificationPreferencesAction();

    expect(prefs.EVENT_REMINDER.enabled).toBe(false);
    expect(prefs.EVENT_REMINDER.config?.hoursBeforeEvent).toBe(4);
    expect(prefs.NEW_SERIES_SESSION.enabled).toBe(false);
    // Unstored types still default to enabled
    expect(prefs.EVENT_CANCELLED.enabled).toBe(true);
  });

  it("falls back to default hoursBeforeEvent when stored config is missing the field", async () => {
    mockPrefFindMany.mockResolvedValue([
      { type: "EVENT_REMINDER", enabled: true, config: {} },
    ]);

    const prefs = await getNotificationPreferencesAction();

    expect(prefs.EVENT_REMINDER.config?.hoursBeforeEvent).toBe(2);
  });

  it("throws Unauthorized when there is no session", async () => {
    mockAuth.mockResolvedValue(null);

    await expect(getNotificationPreferencesAction()).rejects.toThrow(
      "Unauthorized"
    );
  });
});

describe("updateNotificationPreferenceAction", () => {
  describe("back to the type's default with no config", () => {
    it("deletes the row (absence means pushDefault) and revalidates", async () => {
      const result = await updateNotificationPreferenceAction(
        "EVENT_CANCELLED",
        true
      );

      expect(result).toEqual({});
      expect(mockPrefDeleteMany).toHaveBeenCalledWith({
        where: { userId: "user-1", type: "EVENT_CANCELLED" },
      });
      expect(mockPrefUpsert).not.toHaveBeenCalled();
      expect(mockUpdateTag).toHaveBeenCalledWith("user-notifications-user-1");
    });
  });

  describe("persisted row: disabled or enabled with custom config", () => {
    it("upserts when disabling a notification type", async () => {
      const result = await updateNotificationPreferenceAction(
        "EVENT_CANCELLED",
        false
      );

      expect(result).toEqual({});
      expect(mockPrefUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_type: { userId: "user-1", type: "EVENT_CANCELLED" } },
          update: { enabled: false, config: undefined },
          create: expect.objectContaining({
            userId: "user-1",
            type: "EVENT_CANCELLED",
            enabled: false,
          }),
        })
      );
      expect(mockPrefDeleteMany).not.toHaveBeenCalled();
    });

    it("upserts when re-enabling with a custom config", async () => {
      await updateNotificationPreferenceAction("EVENT_REMINDER", true, {
        hoursBeforeEvent: 4,
      });

      expect(mockPrefUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { enabled: true, config: { hoursBeforeEvent: 4 } },
        })
      );
      expect(mockPrefDeleteMany).not.toHaveBeenCalled();
    });
  });

  it("returns an error when there is no session", async () => {
    mockAuth.mockResolvedValue(null);

    const result = await updateNotificationPreferenceAction(
      "EVENT_CANCELLED",
      false
    );

    expect(result.error).toBe("Unauthorized");
    expect(mockPrefUpsert).not.toHaveBeenCalled();
    expect(mockPrefDeleteMany).not.toHaveBeenCalled();
  });

  it.each([
    ["an unknown type", "INVALID_TYPE", true, undefined],
    ["an inherited property name as the type", "constructor", true, undefined],
    ["a non-boolean enabled", "EVENT_CANCELLED", "yes", undefined],
    [
      "a lead time that isn't offered",
      "EVENT_REMINDER",
      true,
      { hoursBeforeEvent: 3 },
    ],
    ["a negative lead time", "EVENT_REMINDER", true, { hoursBeforeEvent: -1 }],
    [
      "a non-numeric lead time",
      "EVENT_REMINDER",
      true,
      { hoursBeforeEvent: "2" },
    ],
    [
      "extra config keys",
      "EVENT_REMINDER",
      true,
      { hoursBeforeEvent: 2, x: 1 },
    ],
    [
      "config on a type that has none",
      "EVENT_CANCELLED",
      false,
      { hoursBeforeEvent: 2 },
    ],
  ])("rejects %s and writes nothing", async (_, type, enabled, config) => {
    const result = await updateNotificationPreferenceAction(
      type as never,
      enabled as never,
      config as never
    );

    expect(result.error).toBe("Invalid notification preference");
    expect(mockPrefUpsert).not.toHaveBeenCalled();
    expect(mockPrefDeleteMany).not.toHaveBeenCalled();
  });

  it("accepts every lead time the settings page offers", async () => {
    for (const hoursBeforeEvent of [1, 2, 4, 24]) {
      const result = await updateNotificationPreferenceAction(
        "EVENT_REMINDER",
        false,
        { hoursBeforeEvent }
      );
      expect(result).toEqual({});
    }
    expect(mockPrefUpsert).toHaveBeenCalledTimes(4);
  });
});

describe("push defaults", () => {
  // No type is default-off yet, so make one.
  beforeEach(() => {
    jest.replaceProperty(REGISTRY.NEW_SERIES_SESSION, "pushDefault", false);
    mockPrefFindMany.mockResolvedValue([]);
  });
  afterEach(() => jest.restoreAllMocks());

  it("a default-off type with no row reads as off", async () => {
    const prefs = await getNotificationPreferencesAction();

    expect(prefs.NEW_SERIES_SESSION.enabled).toBe(false);
    expect(prefs.EVENT_CANCELLED.enabled).toBe(true);
  });

  it("turning a default-off type on stores a row", async () => {
    await updateNotificationPreferenceAction("NEW_SERIES_SESSION", true);

    expect(mockPrefUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: "user-1",
          type: "NEW_SERIES_SESSION",
          enabled: true,
        }),
      })
    );
    expect(mockPrefDeleteMany).not.toHaveBeenCalled();
  });

  it("turning a default-off type back off deletes its row", async () => {
    await updateNotificationPreferenceAction("NEW_SERIES_SESSION", false);

    expect(mockPrefDeleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", type: "NEW_SERIES_SESSION" },
    });
    expect(mockPrefUpsert).not.toHaveBeenCalled();
  });

  it("turning a default-on type back on deletes its row", async () => {
    await updateNotificationPreferenceAction("EVENT_REMINDER", true, {
      hoursBeforeEvent: 2,
    });

    expect(mockPrefDeleteMany).toHaveBeenCalledWith({
      where: { userId: "user-1", type: "EVENT_REMINDER" },
    });
    expect(mockPrefUpsert).not.toHaveBeenCalled();
  });
});

describe("markReadAction", () => {
  it("marks all notifications read, invalidates cache tag, and revalidates layout", async () => {
    mockMarkNotificationsRead.mockResolvedValue(undefined);

    await markReadAction();

    expect(mockMarkNotificationsRead).toHaveBeenCalledWith("user-1");
    expect(mockUpdateTag).toHaveBeenCalledWith("user-notifications-user-1");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("throws Unauthorized when there is no session", async () => {
    mockAuth.mockResolvedValue(null);

    await expect(markReadAction()).rejects.toThrow("Unauthorized");
    expect(mockMarkNotificationsRead).not.toHaveBeenCalled();
  });
});

describe("loadMoreNotificationsAction", () => {
  const cursor = { createdAt: "2026-01-15T10:00:00.000Z", id: "n-20" };
  const page = { items: [], hasMore: false, nextCursor: null };

  it("loads the page after the cursor for the signed-in user", async () => {
    jest.mocked(getInboxNotifications).mockResolvedValue(page);

    expect(await loadMoreNotificationsAction(cursor)).toBe(page);
    expect(getInboxNotifications).toHaveBeenCalledWith({
      userId: "user-1",
      cursor,
      limit: 20,
    });
  });

  it("refuses a malformed cursor", async () => {
    await expect(
      loadMoreNotificationsAction({ createdAt: "yesterday", id: "n-20" })
    ).rejects.toThrow();
    expect(getInboxNotifications).not.toHaveBeenCalled();
  });

  it("refuses a guest", async () => {
    mockAuth.mockResolvedValue(null);
    await expect(loadMoreNotificationsAction(cursor)).rejects.toThrow(
      "Unauthorized"
    );
  });
});
