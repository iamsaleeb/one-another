import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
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

// Static on purpose: metadata renders before the permission check below, so
// the title must not name the Event, which may be a draft.
export const metadata = { title: "Helpers" };

export default async function EventHelpersPage({ params }: Props) {
  const [{ id }, ability] = await Promise.all([params, getAbility()]);
  const event = await getEventById(id);
  if (!event) notFound();

  if (!ability.can("manage_people", eventSubject(event))) notFound();

  const [pendingRequests, resolvedRequests] = await Promise.all([
    getPendingRequestsForResource("EVENT", id),
    getResolvedRequestsForResource("EVENT", id),
  ]);

  return (
    <div className="bg-background min-h-dvh">
      <div className="flex items-center gap-1 px-4 pt-4 pb-2">
        <Link
          href={`/events/${id}`}
          className="text-muted-foreground hover:text-foreground"
          aria-label="Back to event"
          transitionTypes={["nav-back"]}
        >
          <ChevronLeft className="size-5" />
        </Link>
        <h1 className="text-lg font-semibold">{event.title}</h1>
      </div>
      <HelpersTabs
        pendingRequests={pendingRequests}
        resolvedRequests={resolvedRequests}
        basePath={`/events/${id}/helpers`}
      />
    </div>
  );
}
