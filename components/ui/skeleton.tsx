import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const skeletonVariants = cva("bg-accent animate-pulse rounded-md", {
  variants: {
    variant: {
      default: "",
      // Stands in for an input or button: the same height (ADR 0004), so the
      // screen doesn't jump when the real control arrives.
      control: "h-touch",
      // Stands in for a TabsList.
      tabs: "h-12",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

function Skeleton({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof skeletonVariants>) {
  return (
    <div
      data-slot="skeleton"
      className={cn(skeletonVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Skeleton, skeletonVariants };
