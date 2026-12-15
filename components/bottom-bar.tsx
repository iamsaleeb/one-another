import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// A bar fixed to the bottom of the screen, above the home indicator: the tab
// bar, or a page's main action. Pass asChild to render it as a <nav>.
export function BottomBar({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="bottom-bar"
      className={cn(
        "pb-safe bg-card shadow-bar fixed inset-x-0 bottom-0 z-10",
        className
      )}
      {...props}
    />
  );
}
