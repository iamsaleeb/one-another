import { notFound } from "next/navigation";
import { getSeriesById } from "@/domains/series/actions/data";
import { seriesDecisions } from "@/domains/series/lib/decisions";
import { getAbility } from "@/domains/roles";
import { HelpersScreen } from "@/domains/access-requests/components/helpers-screen";

interface Props {
  params: Promise<{ id: string }>;
}

// Static on purpose: metadata renders before the checks below, so the title
// must not name the Series, which may have been removed.
export const metadata = { title: "Helpers" };

export default async function SeriesHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const series = await getSeriesById(id);
  if (!series || !seriesDecisions(series, ability).mayManagePeople) notFound();

  return (
    <HelpersScreen
      resourceType="SERIES"
      resourceId={id}
      resourceName={series.name}
    />
  );
}
