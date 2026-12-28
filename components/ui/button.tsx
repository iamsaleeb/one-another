import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { ButtonPrimitive } from "./button-primitive";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "touch-hitbox inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,box-shadow,opacity] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20",
        "destructive-outline":
          "border border-destructive/30 bg-card text-destructive shadow-xs hover:bg-destructive/10 focus-visible:ring-destructive/20",
        outline:
          "border bg-card shadow-xs hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        "destructive-ghost": "text-destructive hover:bg-destructive/10",
        // A chip that is on, in the nearest `tone-*` accent, or the brand's.
        soft: "bg-tone text-tone-foreground hover:bg-tone/80",
        // Looks like an Input, for a field that opens a picker.
        field:
          "w-full justify-start border border-input bg-transparent text-left text-base font-normal shadow-xs data-placeholder:text-muted-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        // 44px. The sm sizes look smaller and tap the same (touch-hitbox); keep
        // them gap-2 apart so their tap areas don't overlap.
        default: "h-touch px-4 py-2 has-[>svg]:px-3",
        sm: "h-9 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        // Beside a large Input, on a screen with one thing to do.
        lg: "h-12 rounded-lg px-6 text-base has-[>svg]:px-5",
        // A link-like Button in a line of text.
        inline: "p-0 has-[>svg]:p-0",
        icon: "size-touch",
        "icon-sm": "size-9",
      },
    },
    compoundVariants: [
      // As wide inside as an Input.
      { variant: "field", size: "default", class: "px-3" },
      { variant: "field", size: "lg", class: "bg-card px-4 has-[>svg]:px-4" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

type ButtonPrimitiveProps = React.ComponentProps<typeof ButtonPrimitive>;

// Motion gives these handlers its own meaning, so they can't be passed as the
// DOM's.
type MotionHandlers =
  "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd";

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: Omit<React.ComponentProps<"button">, MotionHandlers> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...({ asChild, ...props } as ButtonPrimitiveProps)}
    />
  );
}

export { Button, buttonVariants };
