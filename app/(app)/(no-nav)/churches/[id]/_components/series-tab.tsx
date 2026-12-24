import { Repeat } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { SectionHeading } from "@/components/section-heading";
import { SeriesCard } from "@/domains/series/components/series-card";
import type { getChurchById } from "@/domains/churches/actions/data";

type ChurchWithDetails = NonNullable<Awaited<ReturnType<typeof getChurchById>>>;

interface SeriesTabProps {
  series: ChurchWithDetails["series"];
}

export function SeriesTab({ series }: SeriesTabProps) {
  return (
    <div className="flex flex-col gap-3">
      <SectionHeading>Series</SectionHeading>
      {series.length === 0 ? (
        <EmptyState icon={<Repeat />} title="No series yet" />
      ) : (
        series.map((s) => <SeriesCard key={s.id} series={s} />)
      )}
    </div>
  );
}
