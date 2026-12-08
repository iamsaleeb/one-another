import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { isNativeApp } from "./platform";

// A short buzz to confirm what a tap did, as native apps do. Fire and forget:
// no haptics engine (the web, an old phone) is no reason to fail the action.
export type HapticKind = "tap" | "success" | "warning" | "error";

export function haptic(kind: HapticKind = "tap"): void {
  if (!isNativeApp()) return;
  const done =
    kind === "tap"
      ? Haptics.impact({ style: ImpactStyle.Light })
      : Haptics.notification({
          type:
            kind === "success"
              ? NotificationType.Success
              : kind === "warning"
                ? NotificationType.Warning
                : NotificationType.Error,
        });
  done.catch(() => {});
}
