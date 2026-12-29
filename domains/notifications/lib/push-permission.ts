import { useSyncExternalStore } from "react";
import { Capacitor, type PermissionState } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { AppPush } from "./app-push";
import { isSnoozed, snooze } from "./snooze";

// Whether this phone lets the app show pushes, shared by everything on screen
// that depends on it. The phone decides: this is only what it last said.

// "unknown" on the web, on the server, and until the phone has first answered.
// "prompt" means the system can be asked: it was never answered, or on Android
// pushes were allowed and later turned off in the phone's settings. "prompt-with-rationale"
// is Android after one refusal: the system can be asked once more. "denied"
// can only be changed in the phone's settings.
export type PushPermission = PermissionState | "unknown";

let permission: PushPermission = "unknown";
// Whether the drawer that offers to turn pushes on is open.
let offered = false;
const subscribers = new Set<() => void>();

function changed() {
  subscribers.forEach((notify) => notify());
}

function set(next: PushPermission): PushPermission {
  permission = next;
  changed();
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

const OFFER_AGAIN_DAYS = 14;

// Offers pushes to someone who has just done something worth hearing about.
// Does nothing on the web, once the system has been answered, or while put off.
export function offerPush(): void {
  if (permission !== "prompt" || isSnoozed("push-drawer")) return;
  offered = true;
  changed();
}

// Closing puts the next offer off, however it was closed. After "Turn on" that
// only matters if the system dialog was left without an answer.
function closeOffer(): void {
  offered = false;
  snooze("push-drawer", OFFER_AGAIN_DAYS);
  changed();
}

export function usePushOffer(): { offered: boolean; close: () => void } {
  return {
    offered: useSyncExternalStore(
      subscribe,
      () => offered,
      () => false
    ),
    close: closeOffer,
  };
}
