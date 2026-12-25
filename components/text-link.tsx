import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// A link on a line of its own, such as an info row: a line tall to look at,
// 44px to tap. A link in the middle of a sentence stays a plain one, or its
// tap area would cover the lines around it. Stacked ones are gap-6 apart.
const textLinkVariants = cva("touch-hitbox inline-block", {
  variants: {
    variant: {
      default: "text-primary hover:underline",
      // In small print.
      subtle: "underline underline-offset-4 hover:text-primary",
    },
  },
  defaultVariants: { variant: "default" },
});

export function TextLink({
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
