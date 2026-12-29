import { useSyncExternalStore } from "react";
import { Capacitor, type PermissionState } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { AppPush } from "./app-push";

// Whether this phone lets the app show pushes, shared by everything on screen
// that depends on it. The phone decides: this is only what it last said.

// "unknown" on the web, on the server, and until the phone has first answered.
// "prompt" means the system has never been answered. "prompt-with-rationale"
// is Android after one refusal: the system can be asked once more. "denied"
// can only be changed in the phone's settings.
export type PushPermission = PermissionState | "unknown";

let permission: PushPermission = "unknown";
const subscribers = new Set<() => void>();

function set(next: PushPermission): PushPermission {
  permission = next;
  subscribers.forEach((notify) => notify());
  return next;
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => void subscribers.delete(notify);
}

export function usePushPermission(): PushPermission {
  return useSyncExternalStore(
    subscribe,
    () => permission,
    () => "unknown"
  );
}

export async function refreshPushPermission(): Promise<PushPermission> {
  if (!Capacitor.isNativePlatform()) return permission;
  return set((await PushNotifications.checkPermissions()).receive);
}

// Opens the system dialog. An iPhone shows it only once, ever.
export async function requestPushPermission(): Promise<PushPermission> {
  return set((await PushNotifications.requestPermissions()).receive);
}

// Turns pushes on however the phone still allows: by asking, or by opening its
// settings. The provider notices the change when the user comes back.
export async function turnOnPush(): Promise<void> {
  try {
    if (permission === "denied") await AppPush.openSettings();
    else if (permission === "prompt" || permission === "prompt-with-rationale")
      await requestPushPermission();
  } catch (err) {
    console.error("Failed to turn on pushes:", err);
  }
}
