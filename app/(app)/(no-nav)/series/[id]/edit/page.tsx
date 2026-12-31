import { Card } from "@/components/ui/card";
import { notFound } from "next/navigation";
import { getSeriesById } from "@/domains/series/actions/data";
import { seriesDecisions } from "@/domains/series/lib/decisions";
import { requireSignedIn } from "@/domains/roles";
import { PageHeader } from "@/components/page-header";
import { EditSeriesForm } from "./_components/edit-series-form";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditSeriesPage({ params }: Props) {
  const { id } = await params;
  const [series, { ability }] = await Promise.all([
    getSeriesById(id),
    requireSignedIn(),
  ]);

  if (!series || !seriesDecisions(series, ability).mayEdit) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Edit Series" />
      <div className="px-4 pb-6">
        <Card size="padded">
          <EditSeriesForm
            series={{
              id: series.id,
              name: series.name,
              description: series.description,
              cadence: series.cadence,
              location: series.location,
              category: series.category,
              photoUrl: series.photoUrl,
            }}
            church={series.church}
          />
        </Card>
      </div>
    </div>
  );
}
