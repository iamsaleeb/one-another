import { cn } from "@/lib/utils";

// A bar fixed to the bottom of the screen (the tab bar, an Event's action
// bar): clear of the home indicator, and out of the way while the software
// keyboard is up.
export function BottomBar({
  as: Comp = "div",
  className,
  ...props
}: React.ComponentProps<"div"> & { as?: "div" | "nav" }) {
  return (
    <Comp
      className={cn(
        "pb-safe bg-card hide-with-keyboard fixed right-0 bottom-0 left-0 z-10 shadow-[0px_-2px_31px_0px_#0000001A]",
        className
      )}
      {...props}
    />
  );
}
