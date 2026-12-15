import { notFound } from "next/navigation";
import { HelpersHeader } from "@/domains/access-requests/components/helpers-header";
import { getSeriesById } from "@/domains/series/actions/data";
import { getAbility, seriesSubject } from "@/domains/roles";
import {
  getPendingRequestsForResource,
  getResolvedRequestsForResource,
} from "@/domains/access-requests";
import { HelpersTabs } from "@/domains/access-requests/components/helpers-tabs";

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

  if (!ability.can("manage_staff", seriesSubject(series))) notFound();

  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource("SERIES", id),
    getResolvedRequestsForResource("SERIES", id),
  ]);

  return (
    <div className="bg-background min-h-dvh">
      <HelpersHeader backHref={`/series/${id}`} backLabel="Back to series">
        {series.name}
      </HelpersHeader>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/series/${id}/helpers`}
      />
    </div>
  );
}
