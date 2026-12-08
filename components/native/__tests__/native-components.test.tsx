import { render } from "@testing-library/react";

let native = true;
const keyboardListeners: Record<string, () => void> = {};
const remove = jest.fn();

jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native },
}));
jest.mock("@capacitor/splash-screen", () => ({
  SplashScreen: { hide: jest.fn(() => Promise.resolve()) },
}));
jest.mock("@capacitor/keyboard", () => ({
  Keyboard: {
    addListener: jest.fn((event: string, cb: () => void) => {
      keyboardListeners[event] = cb;
      return Promise.resolve({ remove });
    }),
  },
}));
jest.mock("@capacitor/status-bar", () => ({
  StatusBar: { setStyle: jest.fn(() => Promise.resolve()) },
  Style: { Dark: "DARK", Light: "LIGHT" },
}));

import { SplashScreen } from "@capacitor/splash-screen";
import { Keyboard } from "@capacitor/keyboard";
import { StatusBar } from "@capacitor/status-bar";
import { NativeShell } from "../native-shell";
import { StatusBarStyle } from "../status-bar-style";

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  jest.clearAllMocks();
  native = true;
  for (const key of Object.keys(keyboardListeners))
    delete keyboardListeners[key];
});

describe("NativeShell", () => {
  it("does nothing on the web", () => {
    native = false;
    render(<NativeShell />);
    expect(SplashScreen.hide).not.toHaveBeenCalled();
    expect(Keyboard.addListener).not.toHaveBeenCalled();
  });

  it("hides the splash screen once rendered", () => {
    render(<NativeShell />);
    expect(SplashScreen.hide).toHaveBeenCalled();
  });

  it("marks the page while the keyboard is up", async () => {
    const { unmount } = render(<NativeShell />);
    await flush();
    const root = document.documentElement;

    keyboardListeners.keyboardWillShow();
    expect(root.dataset.keyboardOpen).toBe("");
    keyboardListeners.keyboardWillHide();
    expect(root.dataset.keyboardOpen).toBeUndefined();

    keyboardListeners.keyboardWillShow();
    unmount();
    expect(root.dataset.keyboardOpen).toBeUndefined();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it("removes listeners that arrive after unmounting", async () => {
    const { unmount } = render(<NativeShell />);
    unmount();
    await flush();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});

describe("StatusBarStyle", () => {
  it("uses light text for a dark background", () => {
    render(<StatusBarStyle text="light" />);
    expect(StatusBar.setStyle).toHaveBeenCalledWith({ style: "DARK" });
  });

  it("uses dark text for a light background", () => {
    render(<StatusBarStyle text="dark" />);
    expect(StatusBar.setStyle).toHaveBeenCalledWith({ style: "LIGHT" });
  });

  it("does nothing on the web", () => {
    native = false;
    render(<StatusBarStyle text="light" />);
    expect(StatusBar.setStyle).not.toHaveBeenCalled();
  });
});
