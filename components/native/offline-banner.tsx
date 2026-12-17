"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// The WebView's own connectivity signal. Both WKWebView and Android's WebView
// keep navigator.onLine and the online/offline events in step with the
// phone's network, so no native plugin is needed for this.
function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const getOnline = () => navigator.onLine;
// The server always renders online; the client corrects it after hydration.
const getServerOnline = () => true;

// A pill above the bottom nav while the phone has no connection. Pages that
// are already loaded keep working; this says why actions are failing.
// (A page that fails to load at all gets public/offline.html instead.)
export function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, getOnline, getServerOnline);

  return (
    <div
      role="status"
      aria-live="polite"
      className="bottom-nav-fab keyboard-open:hidden pointer-events-none fixed inset-x-0 z-[60] flex justify-center"
    >
      {!online && (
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
