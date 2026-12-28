"use client";

import { useEffect } from "react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { App } from "@capacitor/app";

// Android's hardware back button: go back while the WebView has history,
// otherwise leave the app. The WebView knows its own history (`canGoBack`);
// counting pathname changes here would count back navigations as forward ones.
export function BackButtonProvider() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let handle: PluginListenerHandle | undefined;
    let removed = false;

    void App.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else void App.exitApp();
    }).then((h) => {
      if (removed) void h.remove();
      else handle = h;
    });

    return () => {
      removed = true;
      void handle?.remove();
    };
  }, []);

  return null;
}
