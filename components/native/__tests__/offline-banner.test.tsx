import { act, render, screen } from "@testing-library/react";
import { OfflineBanner } from "../offline-banner";

let online = true;

beforeAll(() => {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    get: () => online,
  });
});

beforeEach(() => {
  online = true;
});

function goOffline() {
  online = false;
  window.dispatchEvent(new Event("offline"));
}

function goOnline() {
  online = true;
  window.dispatchEvent(new Event("online"));
}

it("shows nothing while connected", () => {
  render(<OfflineBanner />);
  expect(screen.queryByText("No connection")).not.toBeInTheDocument();
});

it("shows the banner when the app starts offline", () => {
  online = false;
  render(<OfflineBanner />);
  expect(screen.getByText("No connection")).toBeInTheDocument();
});

it("follows connection changes", () => {
  render(<OfflineBanner />);
  act(goOffline);
  expect(screen.getByText("No connection")).toBeInTheDocument();
  act(goOnline);
  expect(screen.queryByText("No connection")).not.toBeInTheDocument();
});

it("stops listening on unmount", () => {
  const remove = jest.spyOn(window, "removeEventListener");
  const { unmount } = render(<OfflineBanner />);
  unmount();
  expect(remove).toHaveBeenCalledWith("online", expect.any(Function));
  expect(remove).toHaveBeenCalledWith("offline", expect.any(Function));
  remove.mockRestore();
});
