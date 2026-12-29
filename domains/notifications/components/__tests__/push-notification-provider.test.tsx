import { act, render } from "@testing-library/react";

const mockIsNative = jest.fn();
const mockPlatform = jest.fn();
jest.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => mockIsNative(),
    getPlatform: () => mockPlatform(),
  },
}));

// What the native side would call, by event name. A listener that was removed
// is gone from here.
const listeners = new Map<string, (event: unknown) => void>();
const mockAddListener = jest.fn(
  async (name: string, listener: (event: unknown) => void) => {
    listeners.set(name, listener);
    return { remove: async () => void listeners.delete(name) };
  }
);

const mockCheckPermissions = jest.fn();
const mockRequestPermissions = jest.fn();
jest.mock("@capacitor/push-notifications", () => ({
  PushNotifications: {
    checkPermissions: () => mockCheckPermissions(),
    requestPermissions: () => mockRequestPermissions(),
    addListener: (name: string, listener: () => void) =>
      mockAddListener(name, listener),
  },
}));

jest.mock("@capacitor/app", () => ({
  App: {
    addListener: (name: string, listener: () => void) =>
      mockAddListener(name, listener),
  },
}));

const mockRegister = jest.fn();
jest.mock("../../lib/app-push", () => ({
  AppPush: { register: () => mockRegister() },
}));

const mockRouterPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

const mockToast = jest.fn();
jest.mock("sonner", () => ({
  toast: (...args: unknown[]) => mockToast(...args),
}));

import { refreshPushPermission } from "../../lib/push-permission";
import { PushNotificationProvider } from "../push-notification-provider";

const PUSH_EVENTS = [
  "pushNotificationActionPerformed",
  "pushNotificationReceived",
  "registration",
  "registrationError",
];

// Lets the listeners attach and the permission be read.
const settle = () => act(async () => {});

async function renderProvider(userId: string | null, receive = "granted") {
  mockCheckPermissions.mockResolvedValue({ receive });
  const view = render(<PushNotificationProvider userId={userId} />);
  await settle();
  return view;
}

const fire = (name: string, event: unknown) =>
  act(async () => listeners.get(name)?.(event));

beforeEach(async () => {
  mockIsNative.mockReturnValue(true);
  // The permission outlives a test, as it does a screen.
  mockCheckPermissions.mockResolvedValue({ receive: "prompt" });
  await refreshPushPermission();
  jest.clearAllMocks();
  listeners.clear();
  mockPlatform.mockReturnValue("android");
  mockRegister.mockResolvedValue(undefined);
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
});

describe("PushNotificationProvider", () => {
  it("does nothing on the web", async () => {
    mockIsNative.mockReturnValue(false);

    await renderProvider("u1");

    expect(mockAddListener).not.toHaveBeenCalled();
    expect(mockCheckPermissions).not.toHaveBeenCalled();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it.each(["prompt", "prompt-with-rationale", "denied", "granted"])(
    "never asks on open when permission is %s",
    async (receive) => {
      await renderProvider("u1", receive);

      expect(mockRequestPermissions).not.toHaveBeenCalled();
      expect(mockRegister).toHaveBeenCalledTimes(receive === "granted" ? 1 : 0);
    }
  );

  it("does not register a guest", async () => {
    await renderProvider(null);

    expect(mockRegister).not.toHaveBeenCalled();
  });

  it("listens before it registers", async () => {
    let listening: string[] = [];
    mockRegister.mockImplementation(async () => {
      listening = [...listeners.keys()];
    });

    await renderProvider("u1");

    expect(listening).toEqual(expect.arrayContaining(PUSH_EVENTS));
  });

  it("listens without permission", async () => {
    await renderProvider("u1", "prompt");

    expect([...listeners.keys()]).toEqual(expect.arrayContaining(PUSH_EVENTS));
  });

  // Review Focus 1.
  it("registers again for whoever signs in, without a restart", async () => {
    const { rerender } = await renderProvider(null);

    rerender(<PushNotificationProvider userId="u1" />);
    await settle();
    expect(mockRegister).toHaveBeenCalledTimes(1);

    rerender(<PushNotificationProvider userId="u2" />);
    await settle();
    expect(mockRegister).toHaveBeenCalledTimes(2);
  });

  // Review Focus 2.
  it("registers on returning from the phone's settings with permission", async () => {
    await renderProvider("u1", "denied");
    mockCheckPermissions.mockResolvedValue({ receive: "granted" });

    await fire("appStateChange", { isActive: false });
    expect(mockRegister).not.toHaveBeenCalled();
    await fire("appStateChange", { isActive: true });

    expect(mockRegister).toHaveBeenCalledTimes(1);
  });

  it("tries again on return to the app until the server has the device", async () => {
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    global.fetch = jest
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ ok: true });
    await renderProvider("u1");
    await fire("registration", { value: "fid-123" });
    expect(error).toHaveBeenCalled();

    await fire("appStateChange", { isActive: true });
    expect(mockRegister).toHaveBeenCalledTimes(2);

    await fire("registration", { value: "fid-123" });
    await fire("appStateChange", { isActive: true });
    expect(mockRegister).toHaveBeenCalledTimes(2);
  });

  it("stops listening on unmount, even before it has started", async () => {
    mockCheckPermissions.mockResolvedValue({ receive: "granted" });
    const { unmount } = render(<PushNotificationProvider userId="u1" />);

    unmount();
    await settle();

    expect(mockAddListener).toHaveBeenCalled();
    expect([...listeners.keys()]).toEqual([]);
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it.each(["android", "ios"])(
    "sends the id it is given on %s, every time",
    async (platform) => {
      mockPlatform.mockReturnValue(platform);
      await renderProvider("u1");

      await fire("registration", { value: "fid-123" });
      await fire("registration", { value: "fid-123" });

      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(global.fetch).toHaveBeenCalledWith("/api/push/register-device", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fid: "fid-123", platform }),
      });
    }
  );

  // Review Focus 3: Android can report an id at launch, whoever is there.
  it.each([
    ["a guest", null, "granted"],
    ["someone who hasn't allowed pushes", "u1", "prompt"],
  ])("does not send the id of %s", async (_, userId, receive) => {
    await renderProvider(userId, receive);

    await fire("registration", { value: "fid-123" });

    expect(global.fetch).not.toHaveBeenCalled();
  });

  describe("when something fails", () => {
    let error: jest.SpyInstance;
    beforeEach(() => {
      error = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    it("logs why the server refused the device", async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        text: async () => '{"error":"Unauthorized"}',
      });
      await renderProvider("u1");

      await fire("registration", { value: "fid-123" });

      expect(error).toHaveBeenCalledWith(expect.stringContaining("401"));
    });

    it("logs that the server couldn't be reached", async () => {
      const failure = new Error("offline");
      global.fetch = jest.fn().mockRejectedValue(failure);
      await renderProvider("u1");

      await fire("registration", { value: "fid-123" });

      expect(error).toHaveBeenCalledWith(
        "Failed to register push device:",
        failure
      );
    });

    it("logs that the phone couldn't register", async () => {
      const failure = new Error("no Play services");
      mockRegister.mockRejectedValue(failure);

      await renderProvider("u1");
      await fire("registrationError", { error: "no APNs" });

      expect(error).toHaveBeenCalledWith("Push registration error:", failure);
      expect(error).toHaveBeenCalledWith("Push registration error:", "no APNs");
    });
  });

  it("shows a toast for a push received while the app is open", async () => {
    await renderProvider("u1");

    await fire("pushNotificationReceived", {
      title: "Event Reminder",
      body: "Starts in 2 hours",
    });

    expect(mockToast).toHaveBeenCalledWith("Event Reminder", {
      description: "Starts in 2 hours",
    });
  });

  it.each([
    ["its url", { url: "/events/e1" }, ["/events/e1"]],
    ["nothing without a url", { eventId: "e1", seriesId: "s1" }, null],
  ])("opens %s when a push is tapped", async (_, data, pushed) => {
    await renderProvider("u1");

    await fire("pushNotificationActionPerformed", { notification: { data } });

    expect(mockRouterPush.mock.calls).toEqual(pushed ? [pushed] : []);
  });
});
