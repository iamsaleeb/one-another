import Link from "next/link";
import { Church, MapPin } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CoverImage } from "@/components/cover-image";
import { formatLocality } from "@/lib/address";

interface ChurchCardProps {
  church: {
    id: string;
    name: string;
    photoUrl: string | null;
    address: { suburb: string | null; city: string } | null;
  };
  priority?: boolean;
  followButton?: React.ReactNode;
}

export function ChurchCard({
  church,
  priority = false,
  followButton,
}: ChurchCardProps) {
  const location = church.address ? formatLocality(church.address) : "";

  return (
    <Card size="flush" className="relative isolate">
      <CardContent className="flex gap-3">
        <CoverImage
          src={church.photoUrl}
          icon={Church}
          sizes="80px"
          priority={priority}
          className="size-20 rounded-xl"
        />
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-1">
          {/* Stretched link: the whole card opens the church, the follow button sits above it */}
          <Link
            href={`/churches/${church.id}`}
            className="line-clamp-2 text-sm leading-snug font-semibold after:absolute after:inset-0 after:rounded-2xl"
          >
            {church.name}
          </Link>
          <div className="flex items-center justify-between gap-2">
            {location ? (
              <p className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs">
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{location}</span>
              </p>
            ) : (
              <span />
            )}
            {followButton && (
              <div className="relative z-10 shrink-0">{followButton}</div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
