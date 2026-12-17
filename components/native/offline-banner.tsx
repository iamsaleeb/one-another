"use client";

import { useEffect, useState } from "react";
import type { PluginListenerHandle } from "@capacitor/core";
import { Network } from "@capacitor/network";
import { WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// A pill above the bottom nav while the phone has no connection. Pages that
// are already loaded keep working; this says why actions are failing.
// (A page that fails to load at all gets public/offline.html instead.)
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let handle: PluginListenerHandle | undefined;

    void Network.getStatus().then((status) => {
      if (!cancelled) setOffline(!status.connected);
    });
    void Network.addListener("networkStatusChange", (status) => {
      setOffline(!status.connected);
    }).then((h) => {
      if (cancelled) void h.remove();
      else handle = h;
    });

    return () => {
      cancelled = true;
      void handle?.remove();
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="bottom-nav-fab keyboard-open:hidden pointer-events-none fixed inset-x-0 z-[60] flex justify-center"
    >
      {offline && (
        <Badge
          variant="inverse"
          className="gap-2 px-4 py-2 text-sm shadow-lg [&>svg]:size-4"
        >
          <WifiOff aria-hidden="true" />
          No connection
        </Badge>
      )}
    </div>
  );
}
