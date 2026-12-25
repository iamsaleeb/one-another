import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// A single grey pixel, stretched until the photo arrives.
const PLACEHOLDER =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8e+/+fwAI9AN2hc9PNgAAAABJRU5ErkJggg==";

interface CoverImageProps extends React.ComponentProps<"div"> {
  src: string | null | undefined;
  // Stands in for a missing photo, in the nearest `tone-*` accent.
  icon: LucideIcon;
  sizes: string;
  priority?: boolean;
}

// The photo of a Church, Organiser, Event or Series, filling a box whose size
// and corners `className` sets.
export function CoverImage({
  src,
  icon: Icon,
  sizes,
  priority = false,
  className,
  ...props
}: CoverImageProps) {
  return (
    <div
      data-slot="cover-image"
      className={cn(
        "bg-tone relative flex shrink-0 items-center justify-center overflow-hidden",
        className
      )}
      {...props}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          className="object-cover"
          sizes={sizes}
          priority={priority}
          placeholder="blur"
          blurDataURL={PLACEHOLDER}
        />
      ) : (
        <Icon
          className="text-tone-foreground size-8 opacity-60"
          aria-hidden="true"
        />
      )}
    </div>
  );
}
