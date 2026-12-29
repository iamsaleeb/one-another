import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
}));

const mockCheck = jest.fn();
const mockRequest = jest.fn();
jest.mock("@capacitor/push-notifications", () => ({
  PushNotifications: {
    checkPermissions: () => mockCheck(),
    requestPermissions: () => mockRequest(),
  },
}));
jest.mock("../../lib/app-push", () => ({ AppPush: {} }));

// vaul needs layout APIs jsdom lacks; an open drawer is its content, and a
// button standing in for swiping it away.
jest.mock("@/components/ui/drawer", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Drawer: ({
      open,
      onOpenChange,
      children,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      children?: React.ReactNode;
    }) =>
      open ? (
        <div role="dialog">
          <button onClick={() => onOpenChange(false)}>swipe away</button>
          {children}
        </div>
      ) : null,
    DrawerContent: Pass,
    DrawerHeader: Pass,
    DrawerFooter: Pass,
    DrawerTitle: Pass,
    DrawerDescription: Pass,
  };
});

import { offerPush, refreshPushPermission } from "../../lib/push-permission";
import { isSnoozed, snooze } from "../../lib/snooze";
import { PushDrawer } from "../push-drawer";

const DAY_MS = 24 * 60 * 60 * 1000;
const inDays = (days: number) => new Date(Date.now() + days * DAY_MS);

async function permissionIs(receive: string) {
  mockCheck.mockResolvedValue({ receive });
  await act(() => refreshPushPermission());
}

const click = (name: string) =>
  userEvent.click(screen.getByRole("button", { name }));

beforeEach(async () => {
  jest.clearAllMocks();
  localStorage.clear();
  mockRequest.mockResolvedValue({ receive: "granted" });
  await permissionIs("prompt");
});

describe("PushDrawer", () => {
  it("opens when pushes are offered", () => {
    render(<PushDrawer />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    act(() => offerPush());

    expect(screen.getByText("Get reminders and updates?")).toBeInTheDocument();
    expect(
      screen.getByText(
        "We'll let you know before your events start, and if anything changes."
      )
    ).toBeInTheDocument();
    expect(mockRequest).not.toHaveBeenCalled();
    act(() => screen.getByText("swipe away").click());
  });

  it.each(["prompt-with-rationale", "denied", "granted"])(
    "stays shut when permission is %s, even if that changes later",
    async (receive) => {
      await permissionIs(receive);
      render(<PushDrawer />);

      act(() => offerPush());
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await permissionIs("prompt");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    }
  );

  it("stays shut while it is put off", () => {
    snooze("push-drawer", 14);
    render(<PushDrawer />);

    act(() => offerPush());

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the system dialog from Turn on", async () => {
    render(<PushDrawer />);
    act(() => offerPush());

    await click("Turn on");

    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(["Not now", "swipe away"])(
    "waits 14 days after %s, without asking the system",
    async (button) => {
      render(<PushDrawer />);
      act(() => offerPush());

      await click(button);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockRequest).not.toHaveBeenCalled();
      expect(isSnoozed("push-drawer", inDays(13))).toBe(true);
      expect(isSnoozed("push-drawer", inDays(15))).toBe(false);
    }
  );

  // Android's dialog can be dismissed without an answer.
  it("waits as well when the system dialog gets no answer", async () => {
    mockRequest.mockResolvedValue({ receive: "prompt" });
    render(<PushDrawer />);
    act(() => offerPush());
    await click("Turn on");

    act(() => offerPush());

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
