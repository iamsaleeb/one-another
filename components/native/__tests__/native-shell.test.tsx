import { render, screen } from "@testing-library/react";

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
jest.mock("@capacitor/splash-screen", () => ({
  SplashScreen: { hide: jest.fn(() => Promise.resolve()) },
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

import { SplashScreen } from "@capacitor/splash-screen";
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
  expect(SplashScreen.hide).not.toHaveBeenCalled();
  expect(Keyboard.addListener).not.toHaveBeenCalled();
});

it("hides the splash once mounted", () => {
  render(<NativeShell />);
  expect(SplashScreen.hide).toHaveBeenCalled();
});

// On Android 12+ the splash blocks drawing until hide(), so waiting for a
// frame first would deadlock until the auto-hide fallback.
it("hides the splash without waiting for an animation frame", () => {
  const raf = jest
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation(() => 1);
  render(<NativeShell />);
  expect(SplashScreen.hide).toHaveBeenCalled();
  raf.mockRestore();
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

it("scrolls the focused field into view once the keyboard is up", () => {
  render(
    <>
      <NativeShell />
      <input />
    </>
  );
  const input = screen.getByRole("textbox");
  input.scrollIntoView = jest.fn();
  input.focus();
  listeners.keyboardDidShow();
  expect(input.scrollIntoView).toHaveBeenCalledWith({
    block: "center",
    behavior: "smooth",
  });
});

it("leaves non-fields alone when the keyboard shows", () => {
  render(
    <>
      <NativeShell />
      <button />
    </>
  );
  const button = screen.getByRole("button");
  button.scrollIntoView = jest.fn();
  button.focus();
  listeners.keyboardDidShow();
  expect(button.scrollIntoView).not.toHaveBeenCalled();
});

it("removes its listeners and the class on unmount", async () => {
  const { unmount } = render(<NativeShell />);
  listeners.keyboardWillShow();
  unmount();
  await Promise.resolve();
  expect(remove).toHaveBeenCalledTimes(3);
  expect(root).not.toHaveClass(KEYBOARD_OPEN_CLASS);
});
