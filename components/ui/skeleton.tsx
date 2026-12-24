import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const skeletonVariants = cva(
  "animate-pulse rounded-md bg-accent motion-reduce:animate-none",
  {
    variants: {
      // Stand-ins for a control, as tall as the real one, so the screen doesn't
      // jump when it arrives.
      variant: {
        default: "",
        control: "h-touch w-full",
        "control-lg": "h-12 w-full rounded-lg",
        tabs: "h-12 w-full rounded-lg",
        switch: "h-8 w-13 shrink-0 rounded-full",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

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

export { Skeleton };
