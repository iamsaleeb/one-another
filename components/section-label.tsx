import { cn } from "@/lib/utils";

// The small heading above a group of rows or fields.
export function SectionLabel({
  className,
  children,
  ...props
}: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="section-label"
      className={cn(
        "text-muted-foreground text-xs font-semibold tracking-wide uppercase",
        className
      )}
      {...props}
    >
      {children}
    </p>
  );
}
