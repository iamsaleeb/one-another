import { Repeat } from "lucide-react";
import { getSeries } from "@/domains/series/actions/data";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SeriesCard } from "@/domains/series/components/series-card";

export default async function SeriesPage() {
  const allSeries = await getSeries();

  return (
    <div className="flex flex-col">
      <PageHeader title="Series" description="Recurring events" />

      <div className="flex flex-col gap-3 px-4 py-2">
        {allSeries.length === 0 ? (
          <EmptyState icon={<Repeat />} title="No series yet" />
        ) : (
          allSeries.map((s) => <SeriesCard key={s.id} series={s} />)
        )}
      </div>
    </div>
  );
}
