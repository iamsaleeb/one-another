import Link from "next/link";
import type { Cadence } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { CADENCE_LABELS } from "@/lib/types/search";
import { categoryLabel, categoryTone } from "@/domains/events/categories";

interface SeriesCardProps {
  series: {
    id: string;
    name: string;
    cadence: Cadence;
    category: string;
    location: string;
    _count: { events: number };
  };
}

export function SeriesCard({ series }: SeriesCardProps) {
  return (
    <Link href={`/series/${series.id}`}>
      <Card size="flush" className={categoryTone(series.category)}>
        <CardContent className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground text-xs font-medium">
              {CADENCE_LABELS[series.cadence] ?? series.cadence} ·{" "}
              {series._count.events} upcoming
            </p>
            <Badge variant="soft">{categoryLabel(series.category)}</Badge>
          </div>
          <p className="text-base leading-snug font-semibold">{series.name}</p>
          <p className="text-muted-foreground text-sm">{series.location}</p>
        </CardContent>
      </Card>
    </Link>
  );
}
