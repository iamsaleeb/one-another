import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { isNativeApp } from "./platform";

// A short buzz to confirm what a tap did, as native apps do. Fire and forget:
// no haptics engine (the web, an old phone) is no reason to fail the action.
export type HapticKind = "tap" | "success" | "warning" | "error";

const NOTIFICATIONS: Record<Exclude<HapticKind, "tap">, NotificationType> = {
  success: NotificationType.Success,
  warning: NotificationType.Warning,
  error: NotificationType.Error,
};

export function haptic(kind: HapticKind = "tap"): void {
  if (!isNativeApp()) return;
  const buzz =
    kind === "tap"
      ? Haptics.impact({ style: ImpactStyle.Light })
      : Haptics.notification({ type: NOTIFICATIONS[kind] });
  buzz.catch(() => {});
}

// Buzzes for how a server action came out: an error buzz when it failed,
// otherwise `onSuccess` (none for a toggle that already tapped on press).
// Hands the result back.
export function hapticForResult<T extends { error?: string | null }>(
  result: T,
  onSuccess: HapticKind | null = "success"
): T {
  if (result.error) haptic("error");
  else if (onSuccess) haptic(onSuccess);
  return result;
}
