"use client";

import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TabsBar } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";

// A filter chip: a small rounded button. A chip that is filtering is filled.
export const chipClassName =
  "h-8 shrink-0 gap-1 rounded-full px-3 text-xs font-medium data-[active=true]:border-transparent data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[state=on]:border-transparent data-[state=on]:bg-primary data-[state=on]:text-primary-foreground";

// The row of chips under the page title. It stays below the header as the
// list scrolls, like the tab bars, and scrolls sideways when it is too wide.
export function FilterBar({ children }: { children: React.ReactNode }) {
  return (
    <TabsBar className="-mx-4">
      <div
        role="toolbar"
        aria-label="Filters"
        className="-my-1 flex [scrollbar-width:none] gap-2 overflow-x-auto py-1"
      >
        {children}
      </div>
    </TabsBar>
  );
}

// A chip that opens its choices: a menu or a sheet.
export function ChipButton({
  active,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Button> & { active: boolean }) {
  return (
    <Button
      type="button"
      variant="outline"
      data-active={active}
      className={cn(chipClassName, className)}
      {...props}
    >
      {children}
      <ChevronDown className="size-3.5 opacity-70" />
    </Button>
  );
}

// A chip that is on or off.
export function ChipToggle({
  className,
  ...props
}: React.ComponentProps<typeof Toggle>) {
  return (
    <Toggle
      variant="outline"
      className={cn(chipClassName, className)}
      {...props}
    />
  );
}
