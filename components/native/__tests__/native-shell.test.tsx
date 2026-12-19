import { render } from "@testing-library/react";

const listeners: Record<string, () => void> = {};
const remove = jest.fn();
let native = true;
let platform = "ios";

jest.mock("@capacitor/core", () => ({
  Capacitor: {
    isNativePlatform: () => native,
    getPlatform: () => platform,
  },
}));
jest.mock("@capacitor/keyboard", () => ({
  Keyboard: {
    setAccessoryBarVisible: jest.fn(() => Promise.resolve()),
    addListener: jest.fn((event: string, cb: () => void) => {
      listeners[event] = cb;
      return Promise.resolve({ remove });
    }),
  },
}));

import { Keyboard } from "@capacitor/keyboard";
import { KEYBOARD_OPEN_CLASS, NativeShell } from "../native-shell";

const root = document.documentElement;

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(listeners)) delete listeners[key];
  native = true;
  platform = "ios";
  root.classList.remove(KEYBOARD_OPEN_CLASS);
});

it("does nothing in a browser", () => {
  native = false;
  render(<NativeShell />);
  expect(Keyboard.addListener).not.toHaveBeenCalled();
});

it("hides the keyboard accessory bar on iOS only", () => {
  render(<NativeShell />);
  expect(Keyboard.setAccessoryBarVisible).toHaveBeenCalledWith({
    isVisible: false,
  });

  jest.clearAllMocks();
  platform = "android";
  render(<NativeShell />);
  expect(Keyboard.setAccessoryBarVisible).not.toHaveBeenCalled();
});

it("marks <html> while the keyboard is open", () => {
  render(<NativeShell />);
  listeners.keyboardWillShow();
  expect(root).toHaveClass(KEYBOARD_OPEN_CLASS);
  listeners.keyboardWillHide();
  expect(root).not.toHaveClass(KEYBOARD_OPEN_CLASS);
});

it("removes its listeners and the class on unmount", async () => {
  const { unmount } = render(<NativeShell />);
  listeners.keyboardWillShow();
  unmount();
  await Promise.resolve();
  expect(remove).toHaveBeenCalledTimes(2);
  expect(root).not.toHaveClass(KEYBOARD_OPEN_CLASS);
});
