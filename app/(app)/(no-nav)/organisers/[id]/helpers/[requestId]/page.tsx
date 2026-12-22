import { notFound } from "next/navigation";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { getAbility, organiserSubject } from "@/domains/roles";
import { getAccessRequestById } from "@/domains/access-requests";
import { RequestDetail } from "@/domains/access-requests/components/request-detail";

interface Props {
  params: Promise<{ id: string; requestId: string }>;
}

// Static on purpose: metadata renders before the permission check below, and
// these routes are public, so the title must not name the requester.
export const metadata = { title: "Request detail" };

export default async function OrganiserHelperDetailPage({ params }: Props) {
  const [{ id, requestId }, ability] = await Promise.all([
    params,
    getAbility(),
  ]);

  const [organiser, request] = await Promise.all([
    getOrganiserById(id),
    getAccessRequestById(requestId),
  ]);

  if (!organiser || !request) notFound();
  if (request.organiserId !== id) notFound();

  if (!ability.can("manage_people", organiserSubject(organiser))) notFound();

  const backHref = `/organisers/${id}/helpers`;
  return <RequestDetail request={request} backHref={backHref} />;
}
