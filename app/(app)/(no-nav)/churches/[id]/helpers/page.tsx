import { notFound } from "next/navigation";
import { HelpersHeader } from "@/domains/access-requests/components/helpers-header";
import { getChurchById } from "@/domains/churches/actions/data";
import { getAbility, churchSubject } from "@/domains/roles";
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
  const church = await getChurchById(id);
  return { title: church ? `Helpers — ${church.name}` : "Helpers" };
}

export default async function ChurchHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const church = await getChurchById(id);
  if (!church) notFound();

  if (!ability.can("manage_members", churchSubject({ id }))) notFound();

  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource("CHURCH", id),
    getResolvedRequestsForResource("CHURCH", id),
  ]);

  return (
    <div className="bg-background min-h-dvh">
      <HelpersHeader backHref={`/churches/${id}`} backLabel="Back to church">
        {church.name}
      </HelpersHeader>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/churches/${id}/helpers`}
      />
    </div>
  );
}
