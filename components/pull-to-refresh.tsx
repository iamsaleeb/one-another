"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { haptic } from "@/lib/native/haptics";
import { cn } from "@/lib/utils";

// How far (px) the finger must pull, after resistance, to refresh.
const THRESHOLD = 70;
const MAX_PULL = 110;
// Floating layers render in portals over the page; a touch in one of them
// is never a pull on the page.
const OVERLAYS =
  "[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[data-vaul-drawer],[data-radix-popper-content-wrapper]";

// Pull down at the top of the page to reload its data (router.refresh), as
// in a native app. The browser's own pull-to-refresh is off (see
// `overscroll-behavior` in globals.css), so this one is the only one.
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [pull, setPull] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const pullRef = useRef(0);
  const armed = useRef(false);

  useEffect(() => {
    function onStart(e: TouchEvent) {
      // Only from the very top, with one finger, and not on a drawer,
      // dialog, menu or popover.
      const target = e.target;
      if (
        window.scrollY > 0 ||
        e.touches.length !== 1 ||
        (target instanceof Element && target.closest(OVERLAYS))
      ) {
        start.current = null;
        return;
      }
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }

    function onMove(e: TouchEvent) {
      if (start.current === null) return;
      const dx = e.touches[0].clientX - start.current.x;
      const dy = e.touches[0].clientY - start.current.y;
      // A sideways swipe (a carousel, a chip row) is not a pull: give up on
      // the gesture the moment it runs more across than down.
      if (Math.abs(dx) > Math.abs(dy)) {
        start.current = null;
        setPullDistance(0);
        return;
      }
      if (dy <= 0 || window.scrollY > 0) {
        if (pullRef.current) setPullDistance(0);
        return;
      }
      // Resistance: the content follows the finger less the further it goes.
      const next = Math.min(MAX_PULL, dy * 0.5);
      setPullDistance(next);
      if (next >= THRESHOLD && !armed.current) {
        armed.current = true;
        haptic("tap");
      } else if (next < THRESHOLD) {
        armed.current = false;
      }
    }

    function onEnd() {
      if (start.current === null) return;
      start.current = null;
      if (pullRef.current >= THRESHOLD) {
        startRefresh(() => router.refresh());
      }
      armed.current = false;
      setPullDistance(0);
    }

    function setPullDistance(value: number) {
      pullRef.current = value;
      setPull(value);
    }

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  const shown = isRefreshing ? THRESHOLD * 0.6 : pull;
  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <>
      <div
        aria-hidden={!isRefreshing}
        role="status"
        aria-label={isRefreshing ? "Refreshing" : undefined}
        className={cn(
          "pointer-events-none flex justify-center overflow-hidden",
          pull === 0 && "transition-[height] duration-200"
        )}
        style={{ height: shown }}
      >
        <RefreshCw
          className={cn(
            "text-muted-foreground mt-3 size-5",
            isRefreshing && "animate-spin"
          )}
          style={
            isRefreshing
              ? undefined
              : { opacity: progress, transform: `rotate(${progress * 270}deg)` }
          }
        />
      </div>
      {children}
    </>
  );
}
