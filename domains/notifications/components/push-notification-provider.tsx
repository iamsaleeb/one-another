"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { toast } from "sonner";
import { isAppPath } from "@/lib/app-path";
import { rememberDeviceId } from "../lib/device-id";

async function registerDevice(fid: string) {
  const platform = Capacitor.getPlatform();
  try {
    const res = await fetch("/api/push/register-device", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fid, platform }),
    });
    if (res.ok) {
      rememberDeviceId(fid);
    } else {
      const body = await res.text().catch(() => "(unreadable)");
      console.error(
        `Failed to register push device: ${res.status} ${res.statusText} — ${body}`
      );
    }
  } catch (err) {
    console.error("Failed to register push device:", err);
  }
}

export function PushNotificationProvider() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handles: PluginListenerHandle[] = [];

    async function init() {
      let permStatus = await PushNotifications.checkPermissions();

      if (permStatus.receive === "prompt") {
        permStatus = await PushNotifications.requestPermissions();
      }

      if (permStatus.receive !== "granted") return;

      handles.push(
        await PushNotifications.addListener(
          "registration",
          ({ value }) => void registerDevice(value)
        )
      );

      handles.push(
        await PushNotifications.addListener("registrationError", (err) => {
          console.error("Push registration error:", err.error);
        })
      );

      handles.push(
        await PushNotifications.addListener(
          "pushNotificationReceived",
          (notification) => {
            // Show an in-app toast when a notification arrives while the app
            // is in the foreground (iOS suppresses system banners in this case)
            toast(notification.title ?? "Notification", {
              description: notification.body,
            });
          }
        )
      );

      handles.push(
        await PushNotifications.addListener(
          "pushNotificationActionPerformed",
          (notification) => {
            const data = notification.notification.data as
              { url?: unknown } | undefined;
            if (isAppPath(data?.url)) router.push(data.url);
          }
        )
      );

      await PushNotifications.register();
    }

    init().catch((err: unknown) =>
      console.error("Failed to set up push notifications:", err)
    );

    return () => {
      handles.forEach((h) => void h.remove());
    };
  }, [router]);

  return null;
}
