import { Capacitor } from "@capacitor/core";

// True inside the iOS or Android app; false on the web (and in tests), where
// every native helper below falls back to a web behaviour or does nothing.
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
