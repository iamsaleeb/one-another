"use client";

import { useEffect } from "react";
import type { PluginListenerHandle } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";
import { SplashScreen } from "@capacitor/splash-screen";
import { isNativeApp } from "@/lib/native/platform";

// App-wide native wiring, mounted once in the root layout:
// - holds the splash screen until the first page has rendered (launchAutoHide
//   is off in capacitor.config.ts), so launch shows no blank WebView;
// - marks <html data-keyboard-open> while the software keyboard is up, so the
//   fixed bottom bars (`hide-with-keyboard`) step aside instead of riding on
//   top of it.
export function NativeShell() {
  useEffect(() => {
    if (!isNativeApp()) return;

    SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});

    const root = document.documentElement;
    const handles: PluginListenerHandle[] = [];
    let removed = false;
    const trackListener = (h: PluginListenerHandle) => {
      if (removed) h.remove();
      else handles.push(h);
    };

    Keyboard.addListener("keyboardWillShow", () => {
      root.dataset.keyboardOpen = "";
    }).then(trackListener, () => {});
    Keyboard.addListener("keyboardWillHide", () => {
      delete root.dataset.keyboardOpen;
    }).then(trackListener, () => {});

    return () => {
      removed = true;
      handles.forEach((h) => h.remove());
      delete root.dataset.keyboardOpen;
    };
  }, []);

  return null;
}
