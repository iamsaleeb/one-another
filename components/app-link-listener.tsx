"use client";

import { useEffect, useEffectEvent } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { isAppPath } from "@/lib/app-path";

// The page a link opens, or null for a link to anywhere but the site the app
// is showing: a production link means nothing to an app built for staging.
function linkedPath(link: string): string | null {
  if (!URL.canParse(link)) return null;
  const { origin, pathname, search, hash } = new URL(link);
  const path = pathname + search + hash;
  return origin === window.location.origin && isAppPath(path) ? path : null;
}

// Opens the links the phone hands to the app (see "Links that open the app" in
// README). On every screen, as people leave the sign-in one to fetch their
// code. Capacitor keeps a link that started the app until this listens.
export function AppLinkListener() {
  const router = useRouter();
  const handleLink = useEffectEvent((url: string) => {
    const path = linkedPath(url);
    if (path) router.push(path);
  });

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const handle = App.addListener("appUrlOpen", ({ url }) => handleLink(url));
    return () => void handle.then((h) => h.remove());
  }, []);

  return null;
}
