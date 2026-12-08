import { cn } from "@/lib/utils";

// Holds a page's tabs (or tab-like toggles) and pins them just under the
// sticky app header while the list below scrolls.
export function StickyTabBar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "bg-muted/20 top-below-header sticky z-10 pt-2 backdrop-blur-sm",
        className
      )}
      {...props}
    />
  );
}
