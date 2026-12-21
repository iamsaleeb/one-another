import Link from "next/link";
import Image from "next/image";
import { Check, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EventDatetime } from "./event-datetime";
import { LiveBadge } from "./live-badge";
import { categoryLabel, getCategory } from "../categories";
import { formatDistance } from "@/domains/locations/lib/near";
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
    // Only in "Near me": how far away it is, in metres.
    distance?: number;
  };
  priority?: boolean;
}

export function EventCard({ event, priority = false }: EventCardProps) {
  return (
    <Link href={`/events/${event.id}`}>
      <Card className="overflow-hidden py-0">
        <div className="flex flex-col">
          {event.photoUrl && (
            <div className="relative h-44 w-full">
              <Image
                src={event.photoUrl}
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 640px) 100vw, 50vw"
                priority={priority}
                placeholder="blur"
                blurDataURL="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8e+/+fwAI9AN2hc9PNgAAAABJRU5ErkJggg=="
              />
            </div>
          )}
          <CardContent className="flex flex-col gap-1 p-4">
            <div className="flex items-center justify-between">
              <p className="text-primary text-xs font-semibold tracking-wide uppercase">
                <EventDatetime datetime={event.datetime} />
              </p>
              {event.isDraft ? (
                <Badge variant="warning">Draft</Badge>
              ) : event.cancelledAt ? (
                <Badge className="bg-destructive/10 text-destructive">
                  Cancelled
                </Badge>
              ) : (
                // A Live Event shows "Live" in place of its Category.
                <LiveBadge
                  event={{
                    isDraft: false,
                    datetime: event.datetime,
                    endDatetime: event.endDatetime,
                  }}
                >
                  {(() => {
                    const colors = getCategory(event.category)?.colors;
                    return (
                      <Badge
                        variant="soft"
                        className={colors && `${colors.bg} ${colors.text}`}
                      >
                        {categoryLabel(event.category)}
                      </Badge>
                    );
                  })()}
                </LiveBadge>
              )}
            </div>
            <p className="text-lg leading-snug font-bold">{event.title}</p>
            <p className="text-muted-foreground text-sm font-semibold">
              {hostedByLabel(event.churchName, event.organiser?.name)}
            </p>
            {event.distance !== undefined && (
              <p className="text-muted-foreground flex items-center gap-1 text-xs">
                <MapPin className="size-3 shrink-0" />
                {formatDistance(event.distance)}
              </p>
            )}
            {event.isRegistered && (
              <div className="flex items-center justify-end gap-2">
                <Badge variant="outline" className="gap-1">
                  <Check className="size-3" />
                  Registered
                </Badge>
              </div>
            )}
          </CardContent>
        </div>
      </Card>
    </Link>
  );
}

// An EventCard while it loads: the same Card and padding, with the date,
// badge, title and host as placeholders.
export function EventCardSkeleton() {
  return (
    <Card className="overflow-hidden py-0">
      <CardContent className="flex flex-col gap-1 p-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-5 w-1/2" />
      </CardContent>
    </Card>
  );
}
