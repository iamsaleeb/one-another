import { Card } from "@/components/ui/card";
import { notFound } from "next/navigation";
import { getSeriesById } from "@/domains/series/actions/data";
import { requireSignedIn, seriesSubject } from "@/domains/roles";
import { addressChoice } from "@/domains/locations/lib/place";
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

  if (!series) notFound();
  if (!ability.can("update", seriesSubject(series))) notFound();

  return (
    <div className="mx-auto max-w-lg">
      <PageHeader title="Edit Series" />
      <div className="px-4 pb-6">
        <Card className="gap-0 p-5">
          <EditSeriesForm
            series={{
              id: series.id,
              name: series.name,
              description: series.description,
              cadence: series.cadence,
              atChurch: series.atChurch,
              address: addressChoice(series.address),
              location: series.location ?? "",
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
