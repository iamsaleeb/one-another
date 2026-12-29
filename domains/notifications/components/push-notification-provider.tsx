"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useRouter } from "next/navigation";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { toast } from "sonner";
import { isAppPath } from "@/lib/app-path";
import { AppPush } from "../lib/app-push";
import { rememberDeviceId } from "../lib/device-id";
import {
  refreshPushPermission,
  usePushPermission,
} from "../lib/push-permission";
import { PushDrawer } from "./push-drawer";

// Whether the server now has the device.
async function sendDevice(fid: string): Promise<boolean> {
  const platform = Capacitor.getPlatform();
  try {
    const res = await fetch("/api/push/register-device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fid, platform }),
    });
    if (res.ok) {
      rememberDeviceId(fid);
      return true;
    }
    const body = await res.text().catch(() => "(unreadable)");
    console.error(
      `Failed to register push device: ${res.status} ${res.statusText} — ${body}`
    );
  } catch (err) {
    console.error("Failed to register push device:", err);
  }
  return false;
}

function register() {
  AppPush.register().catch((err: unknown) =>
    console.error("Push registration error:", err)
  );
}

function readPermission() {
  refreshPushPermission().catch((err: unknown) =>
    console.error("Failed to read push permission:", err)
  );
}

interface PushNotificationProviderProps {
  // Whoever is signed in, from the server, or null for a guest. The browser's
  // own copy of the session can be out of date just after signing in.
  userId: string | null;
}

// Registers this phone for the signed-in user's pushes once they are allowed,
// and handles the ones that arrive. It never asks for permission itself: the
// drawer does, after offerPush().
export function PushNotificationProvider({
  userId,
}: PushNotificationProviderProps) {
  const router = useRouter();
  const canRegister = usePushPermission() === "granted" && userId !== null;
  const listening = useRef<Promise<unknown>>(Promise.resolve());
  // Whether the server has this device for this user.
  const registered = useRef(false);

  // Firebase can report an id on its own at launch, whoever is there. It is
  // sent every time, even unchanged, as Firebase advises: an earlier attempt
  // may have failed.
  const handleRegistration = useEffectEvent((fid: string) => {
    if (!canRegister) return;
    void sendDevice(fid).then((sent) => {
      if (sent) registered.current = true;
    });
  });

  // Permission may have been changed in the phone's settings, and an earlier
  // registration may have failed, such as with no connection.
  const handleReturn = useEffectEvent(() => {
    readPermission();
    if (canRegister && !registered.current) register();
  });

  const handleTap = useEffectEvent((data: { url?: unknown } | undefined) => {
    if (isAppPath(data?.url)) router.push(data.url);
  });

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handles = [
      PushNotifications.addListener("registration", ({ value }) =>
        handleRegistration(value)
      ),
      PushNotifications.addListener("registrationError", ({ error }) => {
        console.error("Push registration error:", error);
      }),
      // The system shows no banner while the app is open.
      PushNotifications.addListener(
        "pushNotificationReceived",
        (notification) => {
          toast(notification.title ?? "Notification", {
            description: notification.body,
          });
        }
      ),
      PushNotifications.addListener(
        "pushNotificationActionPerformed",
        ({ notification }) =>
          handleTap(notification.data as { url?: unknown } | undefined)
      ),
      App.addListener("appStateChange", ({ isActive }) => {
        if (isActive) handleReturn();
      }),
    ];
    listening.current = Promise.all(handles);
    listening.current.catch((err: unknown) =>
      console.error("Failed to set up push notifications:", err)
    );
    readPermission();

    return () => {
      handles.forEach(
        (handle) =>
          void handle.then(
            (h) => h.remove(),
            () => {}
          )
      );
    };
  }, []);

  useEffect(() => {
    if (!canRegister) return;
    let cancelled = false;
    registered.current = false;
    // If listening failed, that is already logged, and no id could arrive.
    listening.current.then(
      () => {
        if (!cancelled) register();
      },
      () => {}
    );
    return () => {
      cancelled = true;
    };
    // userId: a different user takes the device over.
  }, [canRegister, userId]);

  return userId === null ? null : <PushDrawer />;
}
