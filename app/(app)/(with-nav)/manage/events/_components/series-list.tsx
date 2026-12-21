import { Repeat } from "lucide-react";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { ItemGroup } from "@/components/ui/item";
import type { ManageableSeries } from "@/domains/series/dal/manageable";
import { placeLabel } from "@/domains/locations/lib/place";
import { CADENCE_LABELS } from "@/lib/types/search";
import { ManageLink } from "../../_components/manage-link";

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
    <ItemGroup spacing="sm">
      {series.map((s) => (
        <ManageLink
          key={s.id}
          href={`/series/${s.id}`}
          title={s.name}
          description={[CADENCE_LABELS[s.cadence] ?? s.cadence, placeLabel(s)]
            .filter(Boolean)
            .join(" · ")}
          badge={`${s._count.events} upcoming`}
        />
      ))}
    </ItemGroup>
  );
}
