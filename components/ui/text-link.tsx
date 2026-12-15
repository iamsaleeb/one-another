import * as React from "react";
import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// A link inside text or an info row. touch-hitbox gives it a 44px tap area
// without changing the line height (ADR 0004).
const textLinkVariants = cva("touch-hitbox", {
  variants: {
    variant: {
      default: "text-primary hover:underline",
      // In muted small print, e.g. the Terms and Privacy links on sign-in.
      subtle: "hover:text-primary underline underline-offset-4",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

function TextLink({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof Link> & VariantProps<typeof textLinkVariants>) {
  return (
    <Link
      data-slot="text-link"
      className={cn(textLinkVariants({ variant }), className)}
      {...props}
    />
  );
}

export { TextLink, textLinkVariants };
