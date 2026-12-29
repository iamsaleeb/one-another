import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockSignOut = jest.fn();
jest.mock("../../actions/auth", () => ({
  signOutAction: (...args: unknown[]) => mockSignOut(...args),
}));

import { rememberDeviceId } from "@/domains/notifications/lib/device-id";
import { SignOutButton } from "../sign-out-button";

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockSignOut.mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

const signOut = async (times: number) => {
  const { unmount } = render(<SignOutButton />);
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(times));
  unmount();
};

describe("SignOutButton", () => {
  // The first try may never reach the server, and a shared phone must not
  // keep the last user's pushes.
  it("withdraws this device on every try", async () => {
    rememberDeviceId("fid-1");

    await signOut(1);
    await signOut(2);

    expect(mockSignOut.mock.calls).toEqual([["fid-1"], ["fid-1"]]);
  });

  it("signs out a device that never registered", async () => {
    await signOut(1);

    expect(mockSignOut).toHaveBeenCalledWith(undefined);
  });

  it("signs out when storage is blocked", async () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    rememberDeviceId("fid-1");

    await signOut(1);

    expect(mockSignOut).toHaveBeenCalledWith(undefined);
  });
});
