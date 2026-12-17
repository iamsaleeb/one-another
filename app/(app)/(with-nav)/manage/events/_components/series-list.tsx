import Link from "next/link";
import { Repeat } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ManageableSeries } from "@/domains/series/dal/manageable";
import { CADENCE_LABELS } from "@/lib/types/search";

export function SeriesList({ series }: { series: ManageableSeries }) {
  if (series.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Repeat />
          </EmptyMedia>
          <EmptyTitle>No series yet</EmptyTitle>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {series.map((s) => (
        <Link key={s.id} href={`/series/${s.id}`}>
          <Card className="py-0">
            <CardContent className="flex flex-col gap-1.5 p-4">
              <div className="flex items-center justify-between">
                <Badge variant="soft">
                  {CADENCE_LABELS[s.cadence] ?? s.cadence}
                </Badge>
                <span className="text-muted-foreground text-xs">
                  {s._count.events} upcoming
                </span>
              </div>
              <p className="text-base leading-snug font-bold">{s.name}</p>
              <p className="text-muted-foreground text-sm">{s.location}</p>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
