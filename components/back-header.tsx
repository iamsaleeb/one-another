import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BackHeaderProps {
  backHref: string;
  backLabel: string;
  children: React.ReactNode;
}

// A pushed screen's header: a back button and the screen's title.
export function BackHeader({ backHref, backLabel, children }: BackHeaderProps) {
  return (
    <div className="flex items-center gap-1 px-4 pt-4 pb-2">
      <Button
        asChild
        variant="ghost"
        size="icon"
        className="text-muted-foreground -ml-3"
      >
        <Link href={backHref} aria-label={backLabel}>
          <ChevronLeft className="size-6" />
        </Link>
      </Button>
      <h1 className="text-lg font-semibold">{children}</h1>
    </div>
  );
}
