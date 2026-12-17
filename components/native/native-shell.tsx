"use client";

import { useEffect } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { Keyboard } from "@capacitor/keyboard";

// Set on <html> while the software keyboard is up; the `keyboard-open:`
// variant in globals.css hangs off it (e.g. to hide the bottom nav).
export const KEYBOARD_OPEN_CLASS = "keyboard-open";

const FIELD = "input, textarea, select, [contenteditable='true']";

// Native-shell setup that belongs to the whole app rather than a screen:
// hides the splash once the first screen has mounted, and wires the keyboard.
export function NativeShell() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    // Straight away, not in requestAnimationFrame: on Android 12+ the splash
    // blocks the window from drawing until hide() is called, so the WebView
    // never produces a frame and a rAF callback would wait for the 10s
    // launchShowDuration fallback. The DOM is committed by now.
    void SplashScreen.hide();

    // iOS shows a prev/next/done bar above the keyboard; native apps don't.
    if (Capacitor.getPlatform() === "ios") {
      void Keyboard.setAccessoryBarVisible({ isVisible: false });
    }

    const root = document.documentElement;
    const handles: Array<Promise<PluginListenerHandle>> = [
      Keyboard.addListener("keyboardWillShow", () => {
        root.classList.add(KEYBOARD_OPEN_CLASS);
      }),
      // The WebView has shrunk above the keyboard by now: make sure the
      // focused field didn't end up under it.
      Keyboard.addListener("keyboardDidShow", () => {
        const field = document.activeElement;
        if (field instanceof HTMLElement && field.matches(FIELD)) {
          field.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }),
      Keyboard.addListener("keyboardWillHide", () => {
        root.classList.remove(KEYBOARD_OPEN_CLASS);
      }),
    ];

    return () => {
      root.classList.remove(KEYBOARD_OPEN_CLASS);
      for (const handle of handles) void handle.then((h) => h.remove());
    };
  }, []);

  return null;
}
