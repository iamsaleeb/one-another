import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { CoverImage } from "@/components/cover-image";

// The parts the pages of an Event, Series, Organiser and Church share.

interface DetailPageProps extends React.ComponentProps<"div"> {
  // The page has a FloatingBar, which its end has to clear.
  floatingBar?: boolean;
}

export function DetailPage({
  floatingBar = false,
  className,
  ...props
}: DetailPageProps) {
  return (
    <div
      data-slot="detail-page"
      className={cn(
        "flex flex-col gap-4 px-4 pt-2",
        floatingBar ? "pb-floating-bar" : "pb-8",
        className
      )}
      {...props}
    />
  );
}

// The photo across the top; a short band in the page's accent without one.
export function DetailCover({
  photoUrl,
  icon,
}: {
  photoUrl: string | null;
  icon: LucideIcon;
}) {
  return (
    <CoverImage
      src={photoUrl}
      icon={icon}
      sizes="100vw"
      priority
      className={cn("rounded-2xl", photoUrl ? "aspect-video" : "h-24")}
    />
  );
}

interface DetailCardProps {
  title: string;
  // Badges above the title.
  badges?: React.ReactNode;
  // Icon buttons beside it: edit, delete and the more menu.
  actions?: React.ReactNode;
  children?: React.ReactNode;
}

export function DetailCard({
  title,
  badges,
  actions,
  children,
}: DetailCardProps) {
  return (
    <Card size="padded">
      <div className="flex flex-col gap-2">
        {(badges || actions) && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">{badges}</div>
            <div className="-mr-2 ml-auto flex shrink-0 items-center gap-2">
              {actions}
            </div>
          </div>
        )}
        <h1 className="text-xl leading-snug font-bold tracking-tight">
          {title}
        </h1>
      </div>
      {children}
    </Card>
  );
}
