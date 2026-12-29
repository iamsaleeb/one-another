import { act, renderHook } from "@testing-library/react";

const mockIsNative = jest.fn();
jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => mockIsNative() },
}));

const mockCheck = jest.fn();
const mockRequest = jest.fn();
jest.mock("@capacitor/push-notifications", () => ({
  PushNotifications: {
    checkPermissions: () => mockCheck(),
    requestPermissions: () => mockRequest(),
  },
}));

const mockOpenSettings = jest.fn();
jest.mock("../app-push", () => ({
  AppPush: { openSettings: () => mockOpenSettings() },
}));

import {
  refreshPushPermission,
  turnOnPush,
  usePushPermission,
} from "../push-permission";

beforeEach(() => {
  jest.clearAllMocks();
  mockIsNative.mockReturnValue(true);
  mockRequest.mockResolvedValue({ receive: "granted" });
  mockOpenSettings.mockResolvedValue(undefined);
});

describe("push permission", () => {
  // First: the store starts out unknown, and later tests change it.
  it("stays unknown on the web, where turning on does nothing", async () => {
    mockIsNative.mockReturnValue(false);

    await expect(refreshPushPermission()).resolves.toBe("unknown");
    await turnOnPush();

    expect(mockCheck).not.toHaveBeenCalled();
    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it("tells components what the phone says now", async () => {
    mockCheck.mockResolvedValue({ receive: "denied" });
    const { result } = renderHook(() => usePushPermission());

    await act(() => refreshPushPermission());
    expect(result.current).toBe("denied");

    mockCheck.mockResolvedValue({ receive: "granted" });
    await act(() => refreshPushPermission());
    expect(result.current).toBe("granted");
  });

  it.each(["prompt", "prompt-with-rationale"])(
    "turns on through the system dialog when it is %s",
    async (receive) => {
      mockCheck.mockResolvedValue({ receive });
      const { result } = renderHook(() => usePushPermission());
      await act(() => refreshPushPermission());

      await act(() => turnOnPush());

      expect(mockRequest).toHaveBeenCalledTimes(1);
      expect(mockOpenSettings).not.toHaveBeenCalled();
      expect(result.current).toBe("granted");
    }
  );

  it("turns on through the phone's settings when it is denied", async () => {
    mockCheck.mockResolvedValue({ receive: "denied" });
    await refreshPushPermission();

    await turnOnPush();

    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it("has nothing to turn on when it is granted", async () => {
    mockCheck.mockResolvedValue({ receive: "granted" });
    await refreshPushPermission();

    await turnOnPush();

    expect(mockRequest).not.toHaveBeenCalled();
    expect(mockOpenSettings).not.toHaveBeenCalled();
  });

  it("logs when the phone can't be asked", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    mockCheck.mockResolvedValue({ receive: "denied" });
    await refreshPushPermission();
    const failure = new Error("not implemented");
    mockOpenSettings.mockRejectedValue(failure);

    await turnOnPush();

    expect(error).toHaveBeenCalledWith("Failed to turn on pushes:", failure);
  });
});
