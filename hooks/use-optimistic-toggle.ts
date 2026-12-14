"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

type ToggleAction = () => Promise<{ error?: string }>;

/**
 * An on/off choice the server keeps, such as following a Church, shown as
 * changed the moment it is tapped. The server's value takes over when its
 * answer arrives; if the server refuses, the toggle goes back and says why.
 */
export function useOptimisticToggle(
  value: boolean,
  { on, off }: { on: ToggleAction; off: ToggleAction }
) {
  const [isPending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(value);

  function toggle() {
    startTransition(async () => {
      setShown(!shown);
      const result = shown ? await off() : await on();
      if (result.error) toast.error(result.error);
    });
  }

  return { shown, isPending, toggle };
}

/**
 * How far a count tied to an on/off choice moves while the screen shows the
 * choice ahead of the server: +1 for one being made, -1 for one being undone.
 */
export function pendingDelta(actual: boolean, shown: boolean): number {
  if (actual === shown) return 0;
  return shown ? 1 : -1;
}
