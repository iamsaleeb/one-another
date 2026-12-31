import { notFound } from "next/navigation";
import { getEventById } from "@/domains/events/actions/data";
import { eventDecisions } from "@/domains/events/lib/decisions";
import { getAbility } from "@/domains/roles";
import { getAccessRequestById } from "@/domains/access-requests";
import { RequestDetail } from "@/domains/access-requests/components/request-detail";

interface Props {
  params: Promise<{ id: string; requestId: string }>;
}

// Static on purpose: metadata renders before the permission check below, and
// these routes are public, so the title must not name the requester.
export const metadata = { title: "Request detail" };

export default async function EventHelperDetailPage({ params }: Props) {
  const [{ id, requestId }, ability] = await Promise.all([
    params,
    getAbility(),
  ]);

  const [event, request] = await Promise.all([
    getEventById(id),
    getAccessRequestById(requestId),
  ]);

  if (!event || !request) notFound();
  if (request.eventId !== id) notFound();

  if (!eventDecisions(event, ability).mayManagePeople) notFound();

  const backHref = `/events/${id}/helpers`;
  return <RequestDetail request={request} backHref={backHref} />;
}
