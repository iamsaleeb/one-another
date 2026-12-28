import { render } from "@testing-library/react";

const listeners: Array<(e: { canGoBack: boolean }) => void> = [];
const remove = jest.fn();

jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => true },
}));
jest.mock("@capacitor/app", () => ({
  App: {
    addListener: jest.fn((_event, cb) => {
      listeners.push(cb);
      return Promise.resolve({ remove });
    }),
    exitApp: jest.fn(),
  },
}));

import { App } from "@capacitor/app";
import { BackButtonProvider } from "../back-button-provider";

const back = jest.spyOn(window.history, "back").mockImplementation(() => {});

beforeEach(() => {
  jest.clearAllMocks();
  listeners.length = 0;
});

it("goes back while the WebView has history", () => {
  render(<BackButtonProvider />);
  listeners[0]!({ canGoBack: true });
  expect(back).toHaveBeenCalled();
  expect(App.exitApp).not.toHaveBeenCalled();
});

it("exits the app when there is nowhere to go back to", () => {
  render(<BackButtonProvider />);
  listeners[0]!({ canGoBack: false });
  expect(App.exitApp).toHaveBeenCalled();
  expect(back).not.toHaveBeenCalled();
});

it("removes its listener on unmount", async () => {
  const { unmount } = render(<BackButtonProvider />);
  await Promise.resolve();
  unmount();
  expect(remove).toHaveBeenCalled();
});
