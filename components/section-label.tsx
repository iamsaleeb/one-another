import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const sectionLabelVariants = cva("text-muted-foreground text-xs uppercase", {
  variants: {
    variant: {
      // Small heading above a group of content.
      default: "font-semibold tracking-wide",
      // A centred, framed label between cards: "| Schedule |".
      framed: "text-center font-bold tracking-widest",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

export function SectionLabel({
  className,
  variant,
  children,
  ...props
}: React.ComponentProps<"p"> & VariantProps<typeof sectionLabelVariants>) {
  return (
    <p
      data-slot="section-label"
      className={cn(sectionLabelVariants({ variant }), className)}
      {...props}
    >
      {variant === "framed" ? <>| {children} |</> : children}
    </p>
  );
}
