import { registerPlugin } from "@capacitor/core";

// Our own native plugin: AppPushPlugin.java and AppPushPlugin.swift. It does
// what @capacitor/push-notifications can't, which still handles permission,
// received pushes and taps.
interface AppPushPlugin {
  // Registers with Firebase. The device's installation id (FID) arrives in the
  // "registration" event of PushNotifications.
  register(): Promise<void>;
  // Opens the phone's notification settings for this app.
  openSettings(): Promise<void>;
}

export const AppPush = registerPlugin<AppPushPlugin>("AppPush");
