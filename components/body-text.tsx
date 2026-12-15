import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Text people read in full, such as a description or a message, written by
// a user. 16px like iOS Body and Material body-large, and line breaks kept
// (ADR 0004).
const bodyTextVariants = cva("text-base leading-relaxed whitespace-pre-line", {
  variants: {
    tone: {
      default: "text-foreground",
      muted: "text-muted-foreground",
    },
  },
  defaultVariants: { tone: "default" },
});

export function BodyText({
  className,
  tone,
  ...props
}: React.ComponentProps<"p"> & VariantProps<typeof bodyTextVariants>) {
  return (
    <p
      data-slot="body-text"
      className={cn(bodyTextVariants({ tone }), className)}
      {...props}
    />
  );
}
