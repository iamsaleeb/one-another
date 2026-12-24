import { notFound } from "next/navigation";
import { getSeriesById } from "@/domains/series/actions/data";
import { getAbility, seriesSubject } from "@/domains/roles";
import { HelpersScreen } from "@/domains/access-requests/components/helpers-screen";

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const series = await getSeriesById(id);
  return { title: series ? `Helpers — ${series.name}` : "Helpers" };
}

export default async function SeriesHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const series = await getSeriesById(id);
  if (!series) notFound();

  if (!ability.can("manage_people", seriesSubject(series))) notFound();

  return (
    <HelpersScreen
      resourceType="SERIES"
      resourceId={id}
      resourceName={series.name}
    />
  );
}
