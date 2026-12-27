"use client";

import type * as React from "react";
import { Switch as SwitchPrimitive } from "@animate-ui/react/primitives/radix-ui";

import { cn } from "@/lib/utils";

// 52x32, the size of a native one.
function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch focus-visible:border-ring focus-visible:ring-ring/50 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input touch-hitbox inline-flex h-8 w-13 shrink-0 items-center rounded-full border border-transparent px-0.5 shadow-xs outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="bg-background pointer-events-none block size-6.5 rounded-full ring-0 data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
