import { cn } from "@/lib/utils";

// The bar under the top nav that holds a page's tabs or filter, and stays
// in view while the list under it scrolls.
export function StickyBar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sticky-bar"
      className={cn(
        "bg-muted/20 sticky top-0 z-10 pt-2 backdrop-blur-sm",
        className
      )}
      {...props}
    />
  );
}
