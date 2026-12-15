import { notFound } from "next/navigation";
import { BackHeader } from "@/components/back-header";
import { getEventById } from "@/domains/events/actions/data";
import { getAbility, eventSubject } from "@/domains/roles";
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
  const event = await getEventById(id);
  return { title: event ? `Helpers — ${event.title}` : "Helpers" };
}

export default async function EventHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const event = await getEventById(id);
  if (!event) notFound();

  if (!ability.can("manage_staff", eventSubject(event))) notFound();

  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource("EVENT", id),
    getResolvedRequestsForResource("EVENT", id),
  ]);

  return (
    <div className="bg-background min-h-dvh">
      <BackHeader backHref={`/events/${id}`} backLabel="Back to event">
        {event.title}
      </BackHeader>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/events/${id}/helpers`}
      />
    </div>
  );
}
