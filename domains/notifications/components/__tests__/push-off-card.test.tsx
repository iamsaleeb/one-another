import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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
jest.mock("../../lib/app-push", () => ({
  AppPush: { openSettings: () => mockOpenSettings() },
}));

import { refreshPushPermission } from "../../lib/push-permission";
import { isSnoozed, snooze } from "../../lib/snooze";
import { PushOffCard } from "../push-off-card";

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);

async function permissionIs(receive: string) {
  mockCheck.mockResolvedValue({ receive });
  await act(() => refreshPushPermission());
}

const click = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockIsNative.mockReturnValue(true);
  mockRequest.mockResolvedValue({ receive: "granted" });
  mockOpenSettings.mockResolvedValue(undefined);
});

describe("PushOffCard", () => {
  // First: the permission outlives a test, and starts out unknown.
  it("shows nothing on the web", async () => {
    mockIsNative.mockReturnValue(false);
    const { container } = render(<PushOffCard />);
    await act(() => refreshPushPermission());

    expect(container).toBeEmptyDOMElement();
  });

  it.each(["prompt", "prompt-with-rationale", "denied"])(
    "says pushes are off when permission is %s",
    async (receive) => {
      await permissionIs(receive);
      render(<PushOffCard />);

      expect(screen.getByText("Notifications are off")).toBeInTheDocument();
      expect(
        screen.getByText(
          "You won't get reminders or changes to your events on this phone."
        )
      ).toBeInTheDocument();
    }
  );

  it("asks the system while it still can, then goes", async () => {
    await permissionIs("prompt");
    const { container } = render(<PushOffCard />);

    await click("Turn on");

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });

  // Review Focus 2.
  it("opens the phone's settings once denied, and goes on return", async () => {
    await permissionIs("denied");
    const { container } = render(<PushOffCard />);

    await click("Turn on");
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    expect(mockRequest).not.toHaveBeenCalled();

    await permissionIs("granted");
    expect(container).toBeEmptyDOMElement();
  });

  it("can be dismissed for 30 days where that is allowed", async () => {
    await permissionIs("denied");
    const { container } = render(<PushOffCard dismissible />);

    await click("Dismiss");

    expect(container).toBeEmptyDOMElement();
    expect(isSnoozed("push-card", inDays(29))).toBe(true);
    expect(isSnoozed("push-card", inDays(31))).toBe(false);
  });

  it("stays dismissed only where it can be", async () => {
    await permissionIs("denied");
    snooze("push-card", 30);

    const { container } = render(<PushOffCard dismissible />);
    expect(container).toBeEmptyDOMElement();

    render(<PushOffCard />);
    expect(screen.getByText("Notifications are off")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Dismiss" })
    ).not.toBeInTheDocument();
  });
});
