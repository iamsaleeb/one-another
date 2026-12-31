import Link from "next/link";
import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { LinkRow } from "@/components/link-row";
import { ListCard } from "@/components/list-card";
import type { ManageableSeries } from "@/domains/series/dal/manageable";
import { CADENCE_LABELS } from "@/lib/types/search";

export function SeriesList({
  series,
  canCreate,
}: {
  series: ManageableSeries;
  canCreate: boolean;
}) {
  if (series.length === 0) {
    return (
      <EmptyState
        icon={<Repeat />}
        title="No series yet"
        action={
          canCreate && (
            <Button asChild>
              <Link href="/series/create">Create series</Link>
            </Button>
          )
        }
      />
    );
  }

  return (
    <ListCard>
      {series.map((s) => (
        <LinkRow
          key={s.id}
          href={`/series/${s.id}`}
          title={s.name}
          description={`${CADENCE_LABELS[s.cadence] ?? s.cadence} · ${s.location}`}
          badge={s.cancelledAt ? "Cancelled" : `${s._count.events} upcoming`}
        />
      ))}
    </ListCard>
  );
}
