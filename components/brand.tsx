import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const brandVariants = cva("text-primary font-bold tracking-tight", {
  variants: {
    size: {
      sm: "text-base",
      default: "text-xl",
      lg: "text-4xl",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

// The app's name, as its logo.
export function Brand({
  className,
  size,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> &
  VariantProps<typeof brandVariants>) {
  return (
    <span
      data-slot="brand"
      className={cn(brandVariants({ size }), className)}
      {...props}
    >
      1Another
    </span>
  );
}
