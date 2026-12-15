import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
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
      <div className="flex items-center gap-1 px-4 pt-4 pb-2">
        <Link
          href={`/organisers/${id}`}
          className="text-muted-foreground hover:text-foreground -ml-3 flex size-11 shrink-0 items-center justify-center"
          aria-label="Back to organiser"
        >
          <ChevronLeft className="size-6" />
        </Link>
        <h1 className="text-lg font-semibold">{organiser.name}</h1>
      </div>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/organisers/${id}/helpers`}
      />
    </div>
  );
}
