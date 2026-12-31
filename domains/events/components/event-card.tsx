import Link from "next/link";
import { CalendarDays, Check, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CADENCE_LABELS } from "@/lib/types/search";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CoverImage } from "@/components/cover-image";
import { DateTile, EventTime } from "./event-datetime";
import { LiveBadge } from "./live-badge";
import { categoryLabel, categoryTone } from "../categories";
import { hostedByLabel } from "@/domains/organisers";

interface EventCardProps {
  event: {
    id: string;
    datetime: Date | null;
    endDatetime: Date | null;
    title: string;
    churchName: string;
    // Who hosts it within its Church, if not the Church itself.
    organiser?: { name: string } | null;
    // A Category id.
    category: string;
    cancelledAt?: Date | null;
    isDraft?: boolean;
    photoUrl?: string | null;
    // Set on the user's own lists, where it marks a registration.
    isRegistered?: boolean;
    // Set when it stands for every session of a Series the user follows.
    series?: { cadence: string; more: number };
  };
  priority?: boolean;
}

// The badge that matters most: Draft, Cancelled, Live, or else the Category.
function EventBadge({ event }: Pick<EventCardProps, "event">) {
  if (event.isDraft) return <Badge variant="warning">Draft</Badge>;
  if (event.cancelledAt)
    return <Badge variant="destructive-soft">Cancelled</Badge>;
  return (
    <LiveBadge
      event={{
        isDraft: false,
        datetime: event.datetime,
        endDatetime: event.endDatetime,
      }}
    >
      <Badge variant="soft">{categoryLabel(event.category)}</Badge>
    </LiveBadge>
  );
}

// "Weekly · 8 more"
function seriesLabel({ cadence, more }: { cadence: string; more: number }) {
  const label = CADENCE_LABELS[cadence] ?? cadence;
  return more > 0 ? `${label} · ${more} more` : label;
}

export function EventCard({ event, priority = false }: EventCardProps) {
  return (
    <Link href={`/events/${event.id}`}>
      <Card size="flush" className={categoryTone(event.category)}>
        {event.photoUrl && (
          <CoverImage
            src={event.photoUrl}
            icon={CalendarDays}
            sizes="(max-width: 640px) 100vw, 50vw"
            priority={priority}
            className="h-40"
          />
        )}
        <CardContent className="flex gap-3">
          <DateTile datetime={event.datetime} />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-muted-foreground text-xs font-medium">
                <EventTime
                  datetime={event.datetime}
                  endDatetime={event.endDatetime}
                />
              </p>
              <EventBadge event={event} />
            </div>
            <p className="text-base leading-snug font-semibold">
              {event.title}
            </p>
            <p className="text-muted-foreground text-sm">
              {hostedByLabel(event.churchName, event.organiser?.name)}
            </p>
            {event.series && (
              <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                <Repeat className="size-3.5 shrink-0" />
                {seriesLabel(event.series)}
              </p>
            )}
            {event.isRegistered && (
              <Badge variant="success" className="mt-1">
                <Check />
                Registered
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// An EventCard while it loads: the same Card and padding, with the date tile,
// time, badge, title and host as placeholders.
export function EventCardSkeleton() {
  return (
    <Card size="flush">
      <CardContent className="flex gap-3">
        <Skeleton className="h-17 w-13 shrink-0 rounded-xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-5 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </CardContent>
    </Card>
  );
}

// A list of Events while it loads.
export function EventListSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: cards }, (_, i) => (
        <EventCardSkeleton key={i} />
      ))}
    </div>
  );
}
