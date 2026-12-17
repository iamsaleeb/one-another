"use client";

import { useEffect } from "react";
import {
  Capacitor,
  SystemBars,
  SystemBarsStyle,
  SystemBarType,
} from "@capacitor/core";

// What sits under the status bar: the orange app header, or the plain page
// background (sign-in, onboarding, legal pages). Each layout declares its own,
// and the style is applied whenever that layout mounts.
export type StatusBarSurface = "primary" | "background";

// SystemBarsStyle names the bar background: Dark = light text and icons.
const STATUS_BAR_STYLE: Record<StatusBarSurface, SystemBarsStyle> = {
  primary: SystemBarsStyle.Dark,
  background: SystemBarsStyle.Light,
};

// TODO(dark mode): when a ThemeProvider lands, "background" should follow the
// resolved theme (Dark text on dark backgrounds), not always be Light.
export function SystemBarsStyleSetter({
  statusBar,
}: {
  statusBar: StatusBarSurface;
}) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    void SystemBars.setStyle({
      style: STATUS_BAR_STYLE[statusBar],
      bar: SystemBarType.StatusBar,
    });
    // The bottom of every screen is light (the bottom nav, action bars or
    // the page), so the Android navigation bar keeps dark icons.
    void SystemBars.setStyle({
      style: SystemBarsStyle.Light,
      bar: SystemBarType.NavigationBar,
    });
  }, [statusBar]);

  return null;
}
