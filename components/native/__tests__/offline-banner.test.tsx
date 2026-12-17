import { act, render, screen } from "@testing-library/react";

interface Status {
  connected: boolean;
}
let initial: Status = { connected: true };
let onChange: ((status: Status) => void) | undefined;
const remove = jest.fn();

jest.mock("@capacitor/network", () => ({
  Network: {
    getStatus: jest.fn(() => Promise.resolve(initial)),
    addListener: jest.fn((_event: string, cb: (status: Status) => void) => {
      onChange = cb;
      return Promise.resolve({ remove });
    }),
  },
}));

import { OfflineBanner } from "../offline-banner";

beforeEach(() => {
  jest.clearAllMocks();
  initial = { connected: true };
  onChange = undefined;
});

async function renderBanner() {
  const view = render(<OfflineBanner />);
  await act(() => Promise.resolve());
  return view;
}

it("shows nothing while connected", async () => {
  await renderBanner();
  expect(screen.queryByText("No connection")).not.toBeInTheDocument();
});

it("shows the banner when the app starts offline", async () => {
  initial = { connected: false };
  await renderBanner();
  expect(screen.getByText("No connection")).toBeInTheDocument();
});

it("follows connection changes", async () => {
  await renderBanner();
  act(() => onChange?.({ connected: false }));
  expect(screen.getByText("No connection")).toBeInTheDocument();
  act(() => onChange?.({ connected: true }));
  expect(screen.queryByText("No connection")).not.toBeInTheDocument();
});

it("removes its listener on unmount", async () => {
  const { unmount } = await renderBanner();
  unmount();
  expect(remove).toHaveBeenCalled();
});

it("removes a listener that resolves after unmount", async () => {
  const { unmount } = render(<OfflineBanner />);
  unmount();
  await act(() => Promise.resolve());
  expect(remove).toHaveBeenCalled();
});
