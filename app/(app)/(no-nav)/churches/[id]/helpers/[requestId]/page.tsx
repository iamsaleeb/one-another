import { notFound } from "next/navigation";
import { getChurchById } from "@/domains/churches/actions/data";
import { getAbility, churchSubject } from "@/domains/roles";
import { getAccessRequestById } from "@/domains/access-requests";
import { RequestDetail } from "@/domains/access-requests/components/request-detail";

interface Props {
  params: Promise<{ id: string; requestId: string }>;
}

// Static on purpose: metadata renders before the permission check below, and
// these routes are public, so the title must not name the requester.
export const metadata = { title: "Request detail" };

export default async function ChurchHelperDetailPage({ params }: Props) {
  const [{ id, requestId }, ability] = await Promise.all([
    params,
    getAbility(),
  ]);

  const [church, request] = await Promise.all([
    getChurchById(id),
    getAccessRequestById(requestId),
  ]);

  if (!church || !request) notFound();
  if (request.churchId !== id) notFound();

  if (!ability.can("manage_people", churchSubject({ id }))) notFound();

  const backHref = `/churches/${id}/helpers`;
  return <RequestDetail request={request} backHref={backHref} />;
}
