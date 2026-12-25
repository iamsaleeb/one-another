import { cn } from "@/lib/utils";

interface SectionHeadingProps extends React.ComponentProps<"div"> {
  // Shown at the end of the line, such as an Add button.
  action?: React.ReactNode;
}

// The heading of a section of a screen, one size everywhere. A group of rows
// or fields takes the smaller SectionLabel.
export function SectionHeading({
  action,
  className,
  children,
  ...props
}: SectionHeadingProps) {
  return (
    <div
      data-slot="section-heading"
      className={cn("flex items-center justify-between gap-2", className)}
      {...props}
    >
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}
