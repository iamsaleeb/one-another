import { notFound } from "next/navigation";
import { HelpersHeader } from "@/domains/access-requests/components/helpers-header";
import { getOrganiserById } from "@/domains/organisers/actions/data";
import { getAbility, organiserSubject } from "@/domains/roles";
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
  const organiser = await getOrganiserById(id);
  return { title: organiser ? `Helpers — ${organiser.name}` : "Helpers" };
}

export default async function OrganiserHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const organiser = await getOrganiserById(id);
  if (!organiser) notFound();

  if (!ability.can("manage_members", organiserSubject(organiser))) notFound();

  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource("ORGANISER", id),
    getResolvedRequestsForResource("ORGANISER", id),
  ]);

  return (
    <div className="bg-background min-h-dvh">
      <HelpersHeader
        backHref={`/organisers/${id}`}
        backLabel="Back to organiser"
      >
        {organiser.name}
      </HelpersHeader>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/organisers/${id}/helpers`}
      />
    </div>
  );
}
