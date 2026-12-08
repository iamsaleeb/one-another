"use client";

import { useEffect } from "react";
import { StatusBar, Style } from "@capacitor/status-bar";
import { isNativeApp } from "@/lib/native/platform";

// Sets the status bar's text colour for the screens under it: "light" text
// over the orange app header, "dark" text over the plain background of the
// sign-in, onboarding and legal screens. The WebView draws edge-to-edge, so
// the bar's background is whatever the page paints under it.
export function StatusBarStyle({ text }: { text: "light" | "dark" }) {
  useEffect(() => {
    if (!isNativeApp()) return;
    // Style.Dark is "for dark backgrounds", i.e. light text.
    StatusBar.setStyle({
      style: text === "light" ? Style.Dark : Style.Light,
    }).catch(() => {});
  }, [text]);

  return null;
}
