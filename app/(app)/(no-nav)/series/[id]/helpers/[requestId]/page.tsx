import { notFound } from "next/navigation";
import { getSeriesById } from "@/domains/series/actions/data";
import { seriesDecisions } from "@/domains/series/lib/decisions";
import { getAbility } from "@/domains/roles";
import { getAccessRequestById } from "@/domains/access-requests";
import { RequestDetail } from "@/domains/access-requests/components/request-detail";

interface Props {
  params: Promise<{ id: string; requestId: string }>;
}

// Static on purpose: metadata renders before the permission check below, and
// these routes are public, so the title must not name the requester.
export const metadata = { title: "Request detail" };

export default async function SeriesHelperDetailPage({ params }: Props) {
  const [{ id, requestId }, ability] = await Promise.all([
    params,
    getAbility(),
  ]);

  const [series, request] = await Promise.all([
    getSeriesById(id),
    getAccessRequestById(requestId),
  ]);

  if (!series || request?.seriesId !== id) notFound();
  if (!seriesDecisions(series, ability).mayManagePeople) notFound();

  const backHref = `/series/${id}/helpers`;
  return <RequestDetail request={request} backHref={backHref} />;
}
